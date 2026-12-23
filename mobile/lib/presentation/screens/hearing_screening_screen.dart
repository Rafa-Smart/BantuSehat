import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_tts/flutter_tts.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/digits_in_noise_service.dart';
import '../../domain/services/hearing_screening_service.dart';
import '../../domain/services/thi_questionnaire.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/screening_charts.dart';
import '../widgets/screening_flow_shell.dart';
import '../widgets/healty_app_bar.dart';
import '../../domain/entities/chat_result_context.dart';
import '../../domain/entities/soap_save_entities.dart';

enum HearingScreeningTab { pureTone, digitsInNoise, tinnitus }

/// Skrining pendengaran 3-in-1 (indikatif, tanpa kalibrasi dB HL):
/// 1. Modified Hughson-Westlake (250-8000 Hz, 7 level logaritmik, catch trial hening, cek stereo L/R)
/// 2. Tugas Digits-in-Noise (DIN) Bahasa Indonesia eksploratif
/// 3. Tinnitus Fine Pitch Matching (250-12000 Hz log + oktaf 0.5x/1x/2x) & THI-25 penuh (FKUI-RSCM)
class HearingScreeningScreen extends StatefulWidget {
  final HealtyAppState appState;
  final HearingScreeningTab initialTab;

  const HearingScreeningScreen({
    super.key,
    required this.appState,
    this.initialTab = HearingScreeningTab.pureTone,
  });

  @override
  State<HearingScreeningScreen> createState() => _HearingScreeningScreenState();
}

class _HearingScreeningScreenState extends State<HearingScreeningScreen> {
  static const _audioChannel = MethodChannel('id.healty.mobile/audio_tone');

  late HearingScreeningTab _activeTab;
  FlutterTts? _tts;
  Timer? _toneTimer;
  Timer? _dinTimer;

  // --- Tab 1: Pure-Tone (Modified Hughson-Westlake) ---
  bool _headphoneConfirmed = false;
  bool _quietRoomConfirmed = false;
  String _stereoCheck =
      'unchecked'; // unchecked | right_ok | reversed | both_ears
  bool _hwStarted = false;
  late HughsonWestlakeEngine _hwEngine;
  HughsonWestlakeSummary? _hwSummary;
  String? _hwMeasurementId;
  bool _playingTone = false;
  bool _hwSaving = false;
  String? _hwSaveError;

  // --- Tab 2: Digits-in-Noise (DIN) ---
  bool _dinStarted = false;
  late DigitsInNoiseSession _dinSession;
  DinSummary? _dinSummary;
  String? _dinMeasurementId;
  String _dinInput = '';
  bool _dinPlaying = false;
  bool _dinSaving = false;
  String? _dinSaveError;

  // --- Tab 3: Tinnitus & Full THI-25 ---
  bool _hasTinnitus = false;
  int _tinnitusPitchHz = 4000;
  String _tinnitusEar = 'both';
  int _thiPage = 0; // 0..4 (5 items per page)
  final Map<int, int> _thiAnswers = {};
  bool _tinnitusDone = false;
  String? _tinnitusMeasurementId;
  bool _tinnitusSaving = false;
  String? _tinnitusSaveError;
  String? _tinnitusStatus;

  // --- History ---
  List<HealthMeasurementEntity> _pureToneHistory = const [];
  List<HealthMeasurementEntity> _dinHistory = const [];
  List<HealthMeasurementEntity> _tinnitusHistory = const [];

  @override
  void initState() {
    super.initState();
    _activeTab = widget.initialTab;
    _hwEngine = HughsonWestlakeEngine(
      seed: DateTime.now().millisecondsSinceEpoch % 10000,
    );
    _dinSession = DigitsInNoiseSession(
      seed: DateTime.now().millisecondsSinceEpoch % 10000,
    );
    _loadHistory();
  }

  FlutterTts? _ensureTts() {
    if (_tts != null) return _tts;
    try {
      final tts = FlutterTts();
      unawaited(tts.setLanguage('id-ID').catchError((_) => 0));
      unawaited(tts.setSpeechRate(0.45).catchError((_) => 0));
      unawaited(tts.setVolume(0.95).catchError((_) => 0));
      _tts = tts;
    } catch (_) {
      _tts = null;
    }
    return _tts;
  }

  @override
  void dispose() {
    _toneTimer?.cancel();
    _dinTimer?.cancel();
    unawaited(_stopAudio(resetUi: false));
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final results = await Future.wait([
        widget.appState.getHealthMeasurementHistory(
          instrumentId: 'hearing_screening',
        ),
        widget.appState.getHealthMeasurementHistory(
          instrumentId: 'digits_in_noise',
        ),
        widget.appState.getHealthMeasurementHistory(
          instrumentId: 'tinnitus_screening',
        ),
      ]);
      if (mounted) {
        setState(() {
          _pureToneHistory = results[0];
          _dinHistory = results[1];
          _tinnitusHistory = results[2];
        });
      }
    } catch (_) {}
  }

  Future<void> _stopAudio({bool resetUi = true}) async {
    _toneTimer?.cancel();
    _toneTimer = null;
    _dinTimer?.cancel();
    _dinTimer = null;
    if (resetUi && mounted && (_playingTone || _dinPlaying)) {
      setState(() {
        _playingTone = false;
        _dinPlaying = false;
      });
    }
    try {
      await _audioChannel.invokeMethod('stopTone');
    } catch (_) {}
    if (_tts != null) {
      try {
        await _tts!.stop();
      } catch (_) {}
    }
  }

  Future<void> _playStereoCheckTone() async {
    _toneTimer?.cancel();
    setState(() => _playingTone = true);
    try {
      await _audioChannel.invokeMethod('playTone', {
        'frequencyHz': 1000,
        'ear': 'right',
        'amplitude': 0.14,
        'durationMs': 700,
      });
    } catch (_) {}
    if (mounted) {
      _toneTimer = Timer(const Duration(milliseconds: 750), () {
        if (mounted) setState(() => _playingTone = false);
      });
    }
  }

  Future<void> _playCurrentHwTone() async {
    _toneTimer?.cancel();
    final prompt = _hwEngine.currentPrompt;
    setState(() => _playingTone = true);
    try {
      if (prompt.isCatchTrial) {
        // Silent catch trial: keep visual state identical without emitting sound.
        await _audioChannel.invokeMethod('stopTone');
      } else {
        await _audioChannel.invokeMethod('playTone', {
          'frequencyHz': prompt.frequencyHz,
          'ear': prompt.ear,
          'amplitude': prompt.amplitude,
          'durationMs': 800,
        });
      }
    } catch (_) {}
    if (mounted) {
      _toneTimer = Timer(const Duration(milliseconds: 850), () {
        if (mounted) setState(() => _playingTone = false);
      });
    }
  }

  void _startHwTest() {
    unawaited(_stopAudio());
    setState(() {
      _hwStarted = true;
      _hwEngine = HughsonWestlakeEngine(
        seed: DateTime.now().millisecondsSinceEpoch % 10000,
      );
      _hwSummary = null;
      _hwMeasurementId = null;
      _hwSaveError = null;
    });
  }

  Future<void> _recordHwResponse({required bool heard}) async {
    _hwEngine.recordResponse(heard: heard);
    if (_hwEngine.isFinished) {
      final summary = _hwEngine.summarize();
      setState(() => _hwSummary = summary);
      await _stopAudio();
      await _saveHwResult(summary);
    } else {
      setState(() {});
      await _stopAudio();
    }
  }

  Future<void> _saveHwResult(HughsonWestlakeSummary summary) async {
    final id = _hwMeasurementId ??= generateUuidV4();
    setState(() {
      _hwSaving = true;
      _hwSaveError = null;
    });
    final effectiveRel = _effectiveHwReliability(summary.reliabilityGrade);
    try {
      final rightDbMap = <String, dynamic>{
        for (final e in summary.rightThresholdRelDb.entries)
          '${e.key}': e.value,
      };
      final leftDbMap = <String, dynamic>{
        for (final e in summary.leftThresholdRelDb.entries) '${e.key}': e.value,
      };
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: 'hearing_screening',
          sourceType: 'pure_tone_response',
          measuredAt: DateTime.now().toUtc(),
          qualityStatus: 'indicative',
          protocolVersion: 'hughson-westlake-uncalibrated-2.0',
          algorithmVersion: 'hw-adaptive-2.0',
          result: {
            'right_heard_hz': summary.rightHeardHz,
            'left_heard_hz': summary.leftHeardHz,
            'right_threshold_rel_db': rightDbMap,
            'left_threshold_rel_db': leftDbMap,
            'catch_trials_total': summary.catchTrialsTotal,
            'catch_false_positives': summary.catchFalsePositives,
            'false_positive_rate': summary.falsePositiveRate,
            'asymmetric_alert': summary.asymmetricAlert,
            'calibrated': false,
          },
          metadata: {
            'platform': 'android',
            'quiet_room_confirmed': _quietRoomConfirmed,
            'headphone_confirmed': _headphoneConfirmed,
            'stereo_check': _stereoCheck,
            'reliability_grade': _reliabilityCode(effectiveRel),
          },
        ),
      );
      widget.appState.attachScanToJourney(
        tab: 'hearing_screening',
        label:
            'Pendengaran HW: Kanan ${summary.rightHeardHz.length}/7, Kiri ${summary.leftHeardHz.length}/7 Hz '
            '(Reliabilitas ${_reliabilityCode(effectiveRel)}${summary.asymmetricAlert ? ", asimetri" : ""})',
      );
      await _loadHistory();
    } catch (e) {
      if (mounted) {
        setState(
          () => _hwSaveError = e.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _hwSaving = false);
    }
  }

  // --- Digits-in-Noise helpers ---
  void _startDinTest() {
    unawaited(_stopAudio());
    setState(() {
      _dinStarted = true;
      _dinSession = DigitsInNoiseSession(
        seed: DateTime.now().millisecondsSinceEpoch % 10000,
      );
      _dinSummary = null;
      _dinMeasurementId = null;
      _dinInput = '';
      _dinSaveError = null;
    });
  }

  Future<void> _playDinTriplet() async {
    _dinTimer?.cancel();
    setState(() => _dinPlaying = true);
    final phrase = _dinSession.spokenPhraseForCurrent();
    final noiseAmp = _dinSession.currentNoiseAmplitude;
    try {
      await _audioChannel.invokeMethod('playNoise', {
        'ear': 'both',
        'amplitude': noiseAmp,
        'durationMs': 3200,
      });
    } catch (_) {}
    try {
      await _ensureTts()?.speak(phrase);
    } catch (_) {}
    if (mounted) {
      _dinTimer = Timer(const Duration(milliseconds: 2200), () {
        if (mounted) setState(() => _dinPlaying = false);
      });
    }
  }

  Future<void> _submitDinInput() async {
    if (_dinInput.length < 3) return;
    await _stopAudio();
    _dinSession.submitResponse(_dinInput);
    _dinInput = '';
    if (_dinSession.isFinished) {
      final summary = _dinSession.summarize();
      setState(() => _dinSummary = summary);
      await _saveDinResult(summary);
    } else {
      setState(() {});
    }
  }

  Future<void> _saveDinResult(DinSummary summary) async {
    final id = _dinMeasurementId ??= generateUuidV4();
    setState(() {
      _dinSaving = true;
      _dinSaveError = null;
    });
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: 'digits_in_noise',
          sourceType: 'digits_in_noise_response',
          measuredAt: DateTime.now().toUtc(),
          qualityStatus: 'indicative',
          protocolVersion: 'din-id-uncalibrated-1.0',
          algorithmVersion: 'din-1up1down-1.0',
          result: {
            'srt_rel_db': summary.srtRelDb,
            'indicative_score_0_100': summary.indicativeScore0To100,
            'trials': summary.trials,
            'correct_triplets': summary.correctTriplets,
            'band': summary.band,
            'snr_trajectory': summary.snrTrajectory,
            'calibrated': false,
          },
          metadata: {
            'platform': 'android',
            'headphone_confirmed': _headphoneConfirmed,
            'quiet_room_confirmed': _quietRoomConfirmed,
            'reliability_grade': 'medium',
          },
        ),
      );
      widget.appState.attachScanToJourney(
        tab: 'digits_in_noise',
        label:
            'Digits-in-Noise: Skor ${summary.indicativeScore0To100}/100 · '
            'SRT-50 ${summary.srtRelDb} dB rel (${summary.correctTriplets}/${summary.trials})',
      );
      await _loadHistory();
    } catch (e) {
      if (mounted) {
        setState(
          () => _dinSaveError = e.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _dinSaving = false);
    }
  }

  // --- Tinnitus & THI-25 helpers ---
  Future<void> _playTinnitusPitch(int hz) async {
    final safeHz = hz.clamp(250, 12000);
    try {
      await _audioChannel.invokeMethod('playTone', {
        'frequencyHz': safeHz,
        'ear': _tinnitusEar,
        'amplitude': 0.14,
        'durationMs': 900,
      });
    } catch (_) {}
  }

  Future<void> _saveTinnitus() async {
    if (_hasTinnitus && _thiAnswers.length < 25) return;
    final id = _tinnitusMeasurementId ??= generateUuidV4();
    setState(() {
      _tinnitusSaving = true;
      _tinnitusSaveError = null;
      _tinnitusStatus = null;
      _tinnitusDone = true;
    });
    final eval = evaluateThi25(_thiAnswers);
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: 'tinnitus_screening',
          sourceType: 'tinnitus_matching',
          measuredAt: DateTime.now().toUtc(),
          qualityStatus: 'indicative',
          protocolVersion: 'thi-25-id-v2.0',
          algorithmVersion: 'thi-fkui-2.0',
          result: {
            'has_tinnitus': _hasTinnitus,
            if (_hasTinnitus) 'matched_hz': _tinnitusPitchHz,
            if (_hasTinnitus) 'ear_side': _tinnitusEar,
            if (_hasTinnitus) 'thi_score': eval.totalScore,
            if (_hasTinnitus) 'thi_grade': eval.grade,
            if (_hasTinnitus) 'functional_score': eval.functionalScore,
            if (_hasTinnitus) 'emotional_score': eval.emotionalScore,
            if (_hasTinnitus) 'catastrophic_score': eval.catastrophicScore,
            'calibrated': false,
          },
          metadata: {
            'platform': 'android',
            'calibrated': false,
            'answered_items': _thiAnswers.length,
            'reliability_grade': 'high',
          },
        ),
      );
      widget.appState.attachScanToJourney(
        tab: 'tinnitus_screening',
        label: _hasTinnitus
            ? 'Tinnitus: $_tinnitusPitchHz Hz ($_tinnitusEar, THI-25 ${eval.totalScore}/100 · ${eval.gradeLabel})'
            : 'Tinnitus: tidak ada keluhan',
      );
      await _loadHistory();
      if (mounted) {
        setState(
          () => _tinnitusStatus = 'Hasil skrining tinnitus & THI-25 tersimpan.',
        );
      }
    } catch (e) {
      if (mounted) {
        final msg = e.toString().replaceFirst('Exception: ', '');
        setState(() {
          _tinnitusSaveError = msg;
          _tinnitusStatus = 'Gagal menyimpan: $msg';
        });
      }
    } finally {
      if (mounted) setState(() => _tinnitusSaving = false);
    }
  }

  ScreeningStage get _currentStage {
    switch (_activeTab) {
      case HearingScreeningTab.pureTone:
        if (!_hwStarted) return ScreeningStage.prepare;
        if (_hwSummary != null) return ScreeningStage.result;
        return ScreeningStage.active;
      case HearingScreeningTab.digitsInNoise:
        if (!_dinStarted) return ScreeningStage.prepare;
        if (_dinSummary != null) return ScreeningStage.result;
        return ScreeningStage.active;
      case HearingScreeningTab.tinnitus:
        if (_tinnitusDone) return ScreeningStage.result;
        if (!_hasTinnitus) return ScreeningStage.prepare;
        if (_thiAnswers.length >= 25) return ScreeningStage.result;
        return ScreeningStage.active;
    }
  }

  ReliabilityGrade _mapReliability(String code) => switch (code) {
    'high' => ReliabilityGrade.high,
    'low' => ReliabilityGrade.low,
    _ => ReliabilityGrade.medium,
  };

  ReliabilityGrade _effectiveHwReliability(String rawCode) {
    final base = _mapReliability(rawCode);
    if (_stereoCheck != 'right_ok' && base == ReliabilityGrade.high) {
      return ReliabilityGrade.medium;
    }
    return base;
  }

  String _reliabilityCode(ReliabilityGrade grade) => switch (grade) {
    ReliabilityGrade.high => 'high',
    ReliabilityGrade.low => 'low',
    ReliabilityGrade.medium => 'medium',
  };

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: HealtyAppBar(
        actions: const [ScreeningEvidenceButton(EvidenceTopic.hearing)],
        title: const Text('Skrining Pendengaran & Tinnitus'),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 28),
        children: [
          ScreeningStageStepper(current: _currentStage, includePractice: false),
          const SizedBox(height: 12),
          _buildModeSelector(),
          const SizedBox(height: 14),
          if (_activeTab == HearingScreeningTab.pureTone)
            _buildPureToneSection(),
          if (_activeTab == HearingScreeningTab.digitsInNoise)
            _buildDinSection(),
          if (_activeTab == HearingScreeningTab.tinnitus)
            _buildTinnitusSection(),
          const SizedBox(height: 18),
          _buildHistoryCard(),
        ],
      ),
    );
  }

  Widget _buildModeSelector() {
    Widget tabChip(HearingScreeningTab tab, String label, IconData icon) {
      final selected = _activeTab == tab;
      return Expanded(
        child: InkWell(
          onTap: () async {
            await _stopAudio();
            if (mounted) setState(() => _activeTab = tab);
          },
          borderRadius: BorderRadius.circular(14),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
            decoration: BoxDecoration(
              color: selected
                  ? AppColors.navy800
                  : Colors.white.withValues(alpha: 0.92),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: selected ? AppColors.navy800 : AppColors.sky200,
              ),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  icon,
                  size: 18,
                  color: selected ? Colors.white : AppColors.navy700,
                ),
                const SizedBox(height: 3),
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: selected ? Colors.white : AppColors.navy800,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Row(
      children: [
        tabChip(
          HearingScreeningTab.pureTone,
          'Nada Murni',
          Icons.graphic_eq_rounded,
        ),
        const SizedBox(width: 8),
        tabChip(
          HearingScreeningTab.digitsInNoise,
          'Digits-in-Noise',
          Icons.record_voice_over_rounded,
        ),
        const SizedBox(width: 8),
        tabChip(
          HearingScreeningTab.tinnitus,
          'Tinnitus THI-25',
          Icons.hearing_disabled_rounded,
        ),
      ],
    );
  }

  Widget _buildPureToneSection() {
    if (!_hwStarted) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Skrining Nada Murni (Modified Hughson-Westlake)',
                  style: AppTypography.titleMedium,
                ),
                const SizedBox(height: 6),
                Text(
                  'Menguji 7 frekuensi (250–8000 Hz) per telinga secara adaptif (turun 2 langkah / naik 1 langkah) '
                  'dengan catch trial hening untuk mencegah tebakan. Tidak terkalibrasi (bukan dB HL), '
                  'bukan audiometri klinis, dan bukan alat diagnosis.',
                  style: AppTypography.bodyMedium,
                ),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFFBEB),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFFDE68A)),
                  ),
                  child: Text(
                    'Keamanan volume: atur volume perangkat sekitar 40–50% sebelum mulai. '
                    'Lepas earphone bila terasa tidak nyaman.',
                    style: AppTypography.caption.copyWith(
                      color: AppColors.navy800,
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  '1. Verifikasi Stereo Kiri / Kanan',
                  style: AppTypography.titleMedium,
                ),
                const SizedBox(height: 6),
                OutlinedButton.icon(
                  onPressed: _playingTone ? null : _playStereoCheckTone,
                  icon: Icon(
                    _playingTone
                        ? Icons.volume_up_rounded
                        : Icons.headphones_rounded,
                  ),
                  label: Text(
                    _playingTone
                        ? 'Memutar Nada Uji Kanan...'
                        : 'Uji Stereo Telinga Kanan (1000 Hz)',
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    ChoiceChip(
                      label: const Text('Terdengar di Kanan'),
                      selected: _stereoCheck == 'right_ok',
                      onSelected: (_) =>
                          setState(() => _stereoCheck = 'right_ok'),
                    ),
                    ChoiceChip(
                      label: const Text('Terdengar di Kiri (Terbalik)'),
                      selected: _stereoCheck == 'reversed',
                      onSelected: (_) =>
                          setState(() => _stereoCheck = 'reversed'),
                    ),
                    ChoiceChip(
                      label: const Text('Kedua Telinga (Mono)'),
                      selected: _stereoCheck == 'both_ears',
                      onSelected: (_) =>
                          setState(() => _stereoCheck = 'both_ears'),
                    ),
                  ],
                ),
                if (_stereoCheck == 'reversed') ...[
                  const SizedBox(height: 6),
                  Text(
                    'Earphone Anda mungkin tertukar kiri/kanan. Tukar posisi sebelum memulai.',
                    style: AppTypography.caption.copyWith(
                      color: AppColors.triageYellow,
                    ),
                  ),
                ],
                const Divider(height: 22),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: _headphoneConfirmed,
                  onChanged: (v) =>
                      setState(() => _headphoneConfirmed = v ?? false),
                  title: const Text(
                    'Saya memakai earphone/headphone kiri & kanan dengan benar',
                  ),
                ),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: _quietRoomConfirmed,
                  onChanged: (v) =>
                      setState(() => _quietRoomConfirmed = v ?? false),
                  title: const Text(
                    'Saya berada di ruangan yang relatif tenang',
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            onPressed: (_headphoneConfirmed && _quietRoomConfirmed)
                ? _startHwTest
                : null,
            icon: const Icon(Icons.hearing_rounded),
            label: const Text('Mulai Skrining Telinga Kanan'),
          ),
        ],
      );
    }

    if (_hwSummary == null) {
      final prompt = _hwEngine.currentPrompt;
      final earStep = prompt.ear == 'right'
          ? 'Langkah 1/2 · Telinga Kanan'
          : 'Langkah 2/2 · Telinga Kiri';
      final freqStepNum = _hwEngine.freqIndex + 1;
      final totalFreqs = _hwEngine.totalFrequencies;

      return FrostedGlassCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(earStep, style: AppTypography.titleMedium),
                Text(
                  'Frekuensi $freqStepNum/$totalFreqs',
                  style: AppTypography.caption.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: LinearProgressIndicator(
                value: _hwEngine.progressFraction,
                minHeight: 7,
                backgroundColor: AppColors.sky100,
                valueColor: const AlwaysStoppedAnimation<Color>(
                  AppColors.sky600,
                ),
              ),
            ),
            const SizedBox(height: 18),
            Container(
              padding: const EdgeInsets.symmetric(vertical: 20, horizontal: 16),
              decoration: BoxDecoration(
                color: AppColors.surfaceOff,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AppColors.sky200),
              ),
              child: Column(
                children: [
                  Text(
                    '${prompt.frequencyHz} Hz',
                    style: AppTypography.displayMedium.copyWith(
                      color: AppColors.navy800,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Level relatif adaptif: ${prompt.relativeDb.toStringAsFixed(0)} dB rel (Langkah ${prompt.levelIndex + 1}/7)',
                    style: AppTypography.caption,
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 14),
                  FilledButton.icon(
                    onPressed: _playingTone ? null : _playCurrentHwTone,
                    icon: Icon(
                      _playingTone
                          ? Icons.volume_up_rounded
                          : Icons.play_arrow_rounded,
                    ),
                    label: Text(
                      _playingTone
                          ? 'Memutar Stimulus...'
                          : 'Putar Nada ${prompt.frequencyHz} Hz',
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            Text(
              'Jawab jujur sesuai yang terdengar. Sebagian percobaan sengaja hening untuk menjaga reliabilitas.',
              style: AppTypography.caption,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _recordHwResponse(heard: false),
                    icon: const Icon(Icons.volume_off_rounded, size: 18),
                    label: const Text('Tidak Terdengar'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: FilledButton.icon(
                    onPressed: () => _recordHwResponse(heard: true),
                    icon: const Icon(Icons.hearing_rounded, size: 18),
                    label: const Text('Terdengar'),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
    }

    final summary = _hwSummary!;
    final totalHeard = summary.rightHeardHz.length + summary.leftHeardHz.length;
    final effectiveRel = _effectiveHwReliability(summary.reliabilityGrade);
    final stereoOk = _stereoCheck == 'right_ok';
    final status =
        (totalHeard == 14 &&
            !summary.asymmetricAlert &&
            effectiveRel != ReliabilityGrade.low)
        ? IndicativeStatus.normal
        : (totalHeard >= 12 && !summary.asymmetricAlert)
        ? IndicativeStatus.monitor
        : IndicativeStatus.consult;
    final relParts = <String>[
      summary.catchTrialsTotal > 0
          ? 'Konsistensi respons: ${summary.catchTrialsTotal - summary.catchFalsePositives}/${summary.catchTrialsTotal} catch trial tepat'
          : 'Tidak terkalibrasi (bukan dB HL)',
      if (!stereoOk) 'Cek stereo kanan belum terverifikasi',
    ];
    final interp =
        '${summarizeHearingOutcome(rightHeardHz: summary.rightHeardHz, leftHeardHz: summary.leftHeardHz, asymmetricAlert: summary.asymmetricAlert)}\n'
        'Telinga kanan terdengar: ${summary.rightHeardHz.isEmpty ? "tidak ada" : "${summary.rightHeardHz.join(", ")} Hz"}\n'
        'Telinga kiri terdengar: ${summary.leftHeardHz.isEmpty ? "tidak ada" : "${summary.leftHeardHz.join(", ")} Hz"}';
    final hwJourneyLabel =
        'Pendengaran HW: Kanan ${summary.rightHeardHz.length}/7, Kiri ${summary.leftHeardHz.length}/7 Hz '
        '(Reliabilitas ${_reliabilityCode(effectiveRel)}${summary.asymmetricAlert ? ", asimetri" : ""})';

    return ScreeningResultCard(
      title: 'Hasil Indikatif Skrining Pendengaran',
      status: status,
      reliability: effectiveRel,
      reliabilityNote: relParts.join(' · '),
      metrics: [
        ScreeningMetricTile(
          label: 'Telinga Kanan',
          value: '${summary.rightHeardHz.length}/7 Hz',
          sublabel: '250–8000 Hz',
          accentColor: AppColors.rose600,
        ),
        ScreeningMetricTile(
          label: 'Telinga Kiri',
          value: '${summary.leftHeardHz.length}/7 Hz',
          sublabel: '250–8000 Hz',
          accentColor: AppColors.navy700,
        ),
        ScreeningMetricTile(
          label: 'Keseimbangan Kiri/Kanan',
          value: summary.asymmetricAlert ? 'Asimetris' : 'Seimbang',
          sublabel: summary.asymmetricAlert
              ? 'Beda ≥12 dB rel'
              : 'Simetris relatif',
          accentColor: summary.asymmetricAlert
              ? AppColors.triageRed
              : AppColors.triageGreen,
        ),
      ],
      chart: AudiogramCurveChart(
        frequenciesHz: hearingFrequenciesHz,
        rightRelDb: summary.rightThresholdRelDb,
        leftRelDb: summary.leftThresholdRelDb,
      ),
      interpretation: interp,
      whenToSeeDoctor:
          'Segera konsultasi ke dokter THT-KL bila penurunan pendengaran terjadi mendadak, '
          'terdapat perbedaan mencolok antara telinga kiri & kanan, nyeri telinga, atau keluar cairan.',
      shareableSummary:
          'BantuSehat · Skrining Pendengaran Hughson-Westlake (Indikatif, Non-dB HL)\n'
          'Kanan: ${summary.rightHeardHz.length}/7 Hz | Kiri: ${summary.leftHeardHz.length}/7 Hz\n'
          'Asimetri: ${summary.asymmetricAlert ? "Ya" : "Tidak"} | Reliabilitas: ${_reliabilityCode(effectiveRel)}',
      saving: _hwSaving,
      saveError: _hwSaveError,
      onRetrySave: () => _saveHwResult(summary),
      onRetake: _startHwTest,
      onConsultAi: () {
        widget.appState.attachScanToJourney(
          tab: 'hearing_screening',
          label: hwJourneyLabel,
        );
        widget.appState.prepareChatDraft(
          'Saya baru menyelesaikan skrining Pendengaran Nada Murni (Modified Hughson-Westlake). Telinga Kanan: ${summary.rightHeardHz.length}/7 frekuensi, Telinga Kiri: ${summary.leftHeardHz.length}/7 frekuensi, Asimetri: ${summary.asymmetricAlert ? "Ya" : "Tidak"}, Reliabilitas: ${_reliabilityCode(effectiveRel)}. Mohon bantu jelaskan arti hasil ini.',
          resultContext: ChatResultContext.of(
            'Pendengaran Nada Murni',
            SoapSources(measurementRecordIds: [?_hwMeasurementId]),
          ),
        );
        widget.appState.setTabIndex(1);
        Navigator.of(context).popUntil((r) => r.isFirst);
      },
    );
  }

  Widget _buildDinSection() {
    if (!_dinStarted) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Tes Digits-in-Noise (DIN) Bahasa Indonesia',
                  style: AppTypography.titleMedium,
                ),
                const SizedBox(height: 6),
                Text(
                  'Tugas buatan BantuSehat: dengarkan 12 triplet angka Bahasa Indonesia di atas derau latar adaptif. Ini berbeda dari hearWHO dan belum memiliki validasi atau norma Bahasa Indonesia.',
                  style: AppTypography.bodyMedium,
                ),
                const SizedBox(height: 8),
                Text(
                  'Catatan: Menggunakan sintetis suara perangkat + derau relatif tidak terkalibrasi (calibrated: false). '
                  'Lebih tahan terhadap perbedaan earphone dibanding nada murni karena berbasis rasio sinyal/derau.',
                  style: AppTypography.caption,
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            onPressed: _startDinTest,
            icon: const Icon(Icons.record_voice_over_rounded),
            label: const Text('Mulai Tes Digits-in-Noise (12 Triplet)'),
          ),
        ],
      );
    }

    if (_dinSummary == null) {
      final trialNum = _dinSession.currentTrialIndex + 1;
      final snr = _dinSession.currentSnrDb;
      final slots = List.generate(
        3,
        (i) => i < _dinInput.length ? _dinInput[i] : '•',
      );

      return FrostedGlassCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Triplet $trialNum / ${DigitsInNoiseSession.totalTrials}',
                  style: AppTypography.titleMedium,
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.sky100,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    'SNR ${snr >= 0 ? "+" : ""}${snr.toStringAsFixed(0)} dB rel',
                    style: AppTypography.caption.copyWith(
                      color: AppColors.navy800,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: LinearProgressIndicator(
                value:
                    _dinSession.currentTrialIndex /
                    DigitsInNoiseSession.totalTrials,
                minHeight: 6,
                backgroundColor: AppColors.sky100,
                valueColor: const AlwaysStoppedAnimation<Color>(
                  AppColors.teal700,
                ),
              ),
            ),
            const SizedBox(height: 14),
            FilledButton.icon(
              onPressed: _dinPlaying ? null : _playDinTriplet,
              icon: Icon(
                _dinPlaying
                    ? Icons.graphic_eq_rounded
                    : Icons.play_circle_fill_rounded,
              ),
              label: Text(
                _dinPlaying
                    ? 'Memutar Derau + 3 Angka...'
                    : 'Putar Derau + 3 Angka',
              ),
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                for (final ch in slots)
                  Container(
                    width: 54,
                    height: 54,
                    margin: const EdgeInsets.symmetric(horizontal: 6),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: AppColors.surfaceOff,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppColors.sky300, width: 1.5),
                    ),
                    child: Text(
                      ch,
                      style: AppTypography.displayMedium.copyWith(
                        color: AppColors.navy800,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 14),
            GridView.count(
              crossAxisCount: 3,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
              childAspectRatio: 2.0,
              children: [
                for (final d in ['1', '2', '3', '4', '5', '6', '7', '8', '9'])
                  OutlinedButton(
                    onPressed: _dinInput.length >= 3
                        ? null
                        : () => setState(() => _dinInput += d),
                    child: Text(d, style: AppTypography.titleLarge),
                  ),
                OutlinedButton(
                  onPressed: _dinInput.isEmpty
                      ? null
                      : () => setState(
                          () => _dinInput = _dinInput.substring(
                            0,
                            _dinInput.length - 1,
                          ),
                        ),
                  child: const Icon(Icons.backspace_outlined, size: 18),
                ),
                OutlinedButton(
                  onPressed: _dinInput.length >= 3
                      ? null
                      : () => setState(() => _dinInput += '0'),
                  child: Text('0', style: AppTypography.titleLarge),
                ),
                FilledButton(
                  onPressed: _dinInput.length == 3 ? _submitDinInput : null,
                  child: const Text('Kirim'),
                ),
              ],
            ),
          ],
        ),
      );
    }

    final summary = _dinSummary!;
    final status = switch (summary.band) {
      'good' => IndicativeStatus.normal,
      'monitor' => IndicativeStatus.monitor,
      _ => IndicativeStatus.consult,
    };
    final accentColor = switch (summary.band) {
      'good' => AppColors.kemenkesGreen,
      'monitor' => AppColors.amber600,
      _ => AppColors.triageRed,
    };
    final interp = switch (summary.band) {
      'good' =>
        'Respons pada tugas 12 triplet ini berada di rentang SNR relatif ${summary.srtRelDb} dB. Tugas belum tervalidasi dan hasil ini tidak menyingkirkan gangguan pendengaran.',
      'monitor' =>
        'Respons pada tugas ini berada di rentang SNR relatif ${summary.srtRelDb} dB. Ulangi hanya sebagai perbandingan pribadi; hasil bukan audiometri.',
      _ =>
        'Respons pada tugas ini memerlukan SNR relatif ${summary.srtRelDb} dB. Pertimbangkan pemeriksaan audiologi/THT-KL, terutama bila ada keluhan; hasil aplikasi bukan audiometri.',
    };
    final dinJourneyLabel =
        'Digits-in-Noise: Skor ${summary.indicativeScore0To100}/100 · '
        'SRT-50 ${summary.srtRelDb} dB rel (${summary.correctTriplets}/${summary.trials})';

    return ScreeningResultCard(
      title: 'Hasil Indikatif Digits-in-Noise (DIN)',
      status: status,
      reliability: ReliabilityGrade.medium,
      reliabilityNote:
          '${summary.trials} triplet selesai · konsistensi sesi bukan bukti akurasi',
      metrics: [
        ScreeningMetricTile(
          label: 'Skor internal aplikasi (bukan norma klinis)',
          value: '${summary.indicativeScore0To100}/100',
          sublabel: 'Berbasis SRT-50',
          accentColor: accentColor,
        ),
        ScreeningMetricTile(
          label: 'SRT-50 Relatif',
          value: '${summary.srtRelDb} dB',
          sublabel: 'Skala aplikasi; bukan dB HL atau norma audiometri',
        ),
        ScreeningMetricTile(
          label: 'Triplet Benar',
          value: '${summary.correctTriplets}/${summary.trials}',
          sublabel: '3 angka tepat',
        ),
      ],
      chart: SparklineTrendChart(
        title: 'Lintasan Adaptif SNR (12 Triplet)',
        values: summary.snrTrajectory,
        unit: 'dB rel',
        color: AppColors.teal700,
      ),
      interpretation: interp,
      whenToSeeDoctor: 'Bila Anda sering kesulitan memahami percakapan di tempat ramai (restoran/rapat) meski suara terdengar cukup keras, konsultasikan ke dokter THT-KL.',
      shareableSummary:
          'BantuSehat · Digits-in-Noise (Indikatif)\n'
          'Skor internal: ${summary.indicativeScore0To100}/100 | SRT relatif aplikasi: ${summary.srtRelDb} dB | Benar: ${summary.correctTriplets}/${summary.trials}. Bukan audiometri.',
      saving: _dinSaving,
      saveError: _dinSaveError,
      onRetrySave: () => _saveDinResult(summary),
      onRetake: _startDinTest,
      onConsultAi: () {
        widget.appState.attachScanToJourney(
          tab: 'digits_in_noise',
          label: dinJourneyLabel,
        );
        widget.appState.prepareChatDraft(
          'Saya baru menyelesaikan tes Digits-in-Noise (12 triplet). Skor internal: ${summary.indicativeScore0To100}/100, SRT-50 relatif: ${summary.srtRelDb} dB, Triplet benar: ${summary.correctTriplets}/${summary.trials}. Mohon bantu jelaskan arti hasil ini.',
          resultContext: ChatResultContext.of(
            'Digits-in-Noise',
            SoapSources(measurementRecordIds: [?_dinMeasurementId]),
          ),
        );
        widget.appState.setTabIndex(1);
        Navigator.of(context).popUntil((r) => r.isFirst);
      },
    );
  }

  Widget _buildTinnitusSection() {
    final eval = evaluateThi25(_thiAnswers);
    final answeredCount = _thiAnswers.length;

    if (_tinnitusDone) {
      final status = (!_hasTinnitus || eval.grade <= 1)
          ? IndicativeStatus.normal
          : eval.grade == 2
          ? IndicativeStatus.monitor
          : IndicativeStatus.consult;
      final earLabel = _tinnitusEar == 'right'
          ? 'Kanan'
          : (_tinnitusEar == 'left' ? 'Kiri' : 'Keduanya');
      final interp = !_hasTinnitus
          ? 'Anda melaporkan tidak mengalami keluhan telinga berdenging (tinnitus). Bila suatu saat muncul dengingan menetap atau mendadak, lakukan evaluasi lebih lanjut.'
          : 'Keluhan tinnitus dicatat pada telinga $earLabel dengan estimasi nada $_tinnitusPitchHz Hz. Skor THI-25: ${eval.totalScore}/100 (${eval.gradeLabel}). ${eval.summary}';
      final journeyLbl = _hasTinnitus
          ? 'Tinnitus: $_tinnitusPitchHz Hz ($_tinnitusEar, THI-25 ${eval.totalScore}/100 · ${eval.gradeLabel})'
          : 'Tinnitus: tidak ada keluhan';

      return ScreeningResultCard(
        title: 'Hasil Skrining Tinnitus & THI-25',
        status: status,
        reliability: ReliabilityGrade.high,
        reliabilityNote: _hasTinnitus
            ? '25/25 butir THI-25 FKUI-RSCM lengkap'
            : 'Laporan tidak ada keluhan tinnitus',
        metrics: [
          ScreeningMetricTile(
            label: 'Keluhan Tinnitus',
            value: _hasTinnitus ? 'Ada ($earLabel)' : 'Tidak Ada',
            sublabel: _hasTinnitus
                ? 'Nada ~$_tinnitusPitchHz Hz'
                : 'Skrining negatif',
            accentColor: status == IndicativeStatus.normal
                ? AppColors.kemenkesGreen
                : status == IndicativeStatus.monitor
                ? AppColors.amber600
                : AppColors.triageRed,
          ),
          ScreeningMetricTile(
            label: 'Skor THI-25',
            value: _hasTinnitus ? '${eval.totalScore}/100' : '0/100',
            sublabel: _hasTinnitus ? eval.gradeLabel : 'Tidak ada dampak',
          ),
        ],
        chart: _hasTinnitus
            ? BarComparisonChart(
                title: 'Subskala THI-25 (Fungsional · Emosional · Katastropik)',
                items: [
                  BarChartItem(
                    label: 'Fungsional (11 butir)',
                    value: eval.functionalScore.toDouble(),
                    maxValue: 44,
                    valueText: '${eval.functionalScore}/44',
                    color: AppColors.sky600,
                  ),
                  BarChartItem(
                    label: 'Emosional (9 butir)',
                    value: eval.emotionalScore.toDouble(),
                    maxValue: 36,
                    valueText: '${eval.emotionalScore}/36',
                    color: AppColors.teal700,
                  ),
                  BarChartItem(
                    label: 'Katastropik (5 butir)',
                    value: eval.catastrophicScore.toDouble(),
                    maxValue: 20,
                    valueText: '${eval.catastrophicScore}/20',
                    color: AppColors.rose600,
                  ),
                ],
              )
            : null,
        interpretation: interp,
        whenToSeeDoctor: 'Segera konsultasi ke dokter THT-KL bila tinnitus hanya terdengar di satu telinga, berdenyut mengikuti detak nadi, atau disertai penurunan pendengaran dan pusing berputar.',
        shareableSummary: _hasTinnitus
            ? 'BantuSehat · Skrining Tinnitus THI-25: ${eval.totalScore}/100 (${eval.gradeLabel}), ~$tinnitusSummaryHzLabel(), sisi $earLabel.'
            : 'BantuSehat · Skrining Tinnitus: Tidak ada keluhan berdenging.',
        saving: _tinnitusSaving,
        saveError: _tinnitusSaveError,
        onRetrySave: _saveTinnitus,
        onRetake: () => setState(() {
          _tinnitusDone = false;
          _tinnitusMeasurementId = null;
          _tinnitusSaveError = null;
          _tinnitusStatus = null;
          _thiPage = 0;
          _thiAnswers.clear();
        }),
        onConsultAi: () {
          widget.appState.attachScanToJourney(
            tab: 'tinnitus_screening',
            label: journeyLbl,
          );
          widget.appState.prepareChatDraft(
            _hasTinnitus
                ? 'Saya baru menyelesaikan skrining Tinnitus (nada ~$_tinnitusPitchHz Hz di telinga $earLabel) dengan skor THI-25 ${eval.totalScore}/100 (${eval.gradeLabel}). Mohon bantu jelaskan langkah penanganan awal dan kapan harus ke dokter THT.'
                : 'Saya baru menyelesaikan skrining Tinnitus dan tidak mengalami keluhan berdenging. Mohon berikan tips menjaga kesehatan pendengaran.',
            resultContext: ChatResultContext.of(
              'Skrining Tinnitus',
              SoapSources(measurementRecordIds: [?_tinnitusMeasurementId]),
            ),
          );
          widget.appState.setTabIndex(1);
          Navigator.of(context).popUntil((r) => r.isFirst);
        },
      );
    }

    final logMin = math.log(250) / math.ln2;
    final logMax = math.log(12000) / math.ln2;
    final logVal = (math.log(_tinnitusPitchHz.clamp(250, 12000)) / math.ln2)
        .clamp(logMin, logMax);

    final startIdx = _thiPage * 5;
    final pageQuestions = thiQuestions25.sublist(startIdx, startIdx + 5);
    final canSaveTinnitus =
        !_tinnitusSaving && (!_hasTinnitus || answeredCount >= 25);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Skrining Tinnitus & Kuesioner THI-25 (FKUI-RSCM)',
                style: AppTypography.titleMedium,
              ),
              const SizedBox(height: 6),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Mengalami telinga berdenging (tinnitus)'),
                value: _hasTinnitus,
                onChanged: (v) => setState(() => _hasTinnitus = v),
              ),
              if (_hasTinnitus) ...[
                const Divider(height: 18),
                Text(
                  '1. Fine Pitch Matching Logaritmik: $_tinnitusPitchHz Hz',
                  style: AppTypography.titleMedium,
                ),
                Slider(
                  value: logVal,
                  min: logMin,
                  max: logMax,
                  onChanged: (v) {
                    final hz = math.pow(2, v).round().clamp(250, 12000);
                    setState(() => _tinnitusPitchHz = (hz / 25).round() * 25);
                  },
                ),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final hz in tinnitusPitchPresetsHz)
                      ChoiceChip(
                        label: Text('$hz Hz'),
                        selected: _tinnitusPitchHz == hz,
                        onSelected: (_) =>
                            setState(() => _tinnitusPitchHz = hz),
                      ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  'Cek Oktaf (cegah bias oktaf ±1):',
                  style: AppTypography.caption,
                ),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    OutlinedButton(
                      onPressed: () => _playTinnitusPitch(
                        (_tinnitusPitchHz ~/ 2).clamp(250, 12000),
                      ),
                      child: Text(
                        '0.5× (${(_tinnitusPitchHz ~/ 2).clamp(250, 12000)} Hz)',
                      ),
                    ),
                    FilledButton.icon(
                      onPressed: () => _playTinnitusPitch(_tinnitusPitchHz),
                      icon: const Icon(Icons.volume_up_rounded, size: 16),
                      label: Text('1× ($_tinnitusPitchHz Hz)'),
                    ),
                    OutlinedButton(
                      onPressed: () => _playTinnitusPitch(
                        (_tinnitusPitchHz * 2).clamp(250, 12000),
                      ),
                      child: Text(
                        '2× (${(_tinnitusPitchHz * 2).clamp(250, 12000)} Hz)',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  children: [
                    for (final side in ['right', 'left', 'both'])
                      ChoiceChip(
                        label: Text(
                          side == 'right'
                              ? 'Kanan'
                              : (side == 'left' ? 'Kiri' : 'Keduanya'),
                        ),
                        selected: _tinnitusEar == side,
                        onSelected: (_) => setState(() => _tinnitusEar = side),
                      ),
                  ],
                ),
                const Divider(height: 24),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      '2. Kuesioner THI-25 · Halaman ${_thiPage + 1}/5',
                      style: AppTypography.titleMedium,
                    ),
                    Text(
                      '$answeredCount/25 terjawab',
                      style: AppTypography.caption.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                for (final q in pageQuestions)
                  Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceOff,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppColors.sky200),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${q.number}. ${q.text}',
                          style: AppTypography.bodyMedium,
                        ),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 8,
                          children: [
                            for (final opt in const [
                              (0, 'Tidak (0)'),
                              (2, 'Kadang (2)'),
                              (4, 'Ya (4)'),
                            ])
                              ChoiceChip(
                                label: Text(opt.$2),
                                selected: _thiAnswers[q.number] == opt.$1,
                                onSelected: (_) => setState(
                                  () => _thiAnswers[q.number] = opt.$1,
                                ),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: _thiPage > 0
                            ? () => setState(() => _thiPage--)
                            : null,
                        child: const Text('Sebelumnya'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: OutlinedButton(
                        onPressed: _thiPage < 4
                            ? () => setState(() => _thiPage++)
                            : null,
                        child: const Text('Berikutnya'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                if (answeredCount < 25)
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppColors.sky100.withValues(alpha: 0.65),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Text(
                      'Terjawab $answeredCount/25 pertanyaan — lengkapi semua 25 butir di seluruh halaman untuk melihat skor & derajat THI-25.',
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.navy800,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  )
                else ...[
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppColors.sky100.withValues(alpha: 0.65),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Skor THI-25: ${eval.totalScore}/100 · ${eval.gradeLabel}',
                          style: AppTypography.titleMedium,
                        ),
                        const SizedBox(height: 4),
                        Text(eval.summary, style: AppTypography.bodySmall),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  BarComparisonChart(
                    title: 'Subskala THI-25 (Fungsional · Emosional · Katastropik)',
                    items: [
                      BarChartItem(
                        label: 'Fungsional (11 butir)',
                        value: eval.functionalScore.toDouble(),
                        maxValue: 44,
                        valueText: '${eval.functionalScore}/44',
                        color: AppColors.sky600,
                      ),
                      BarChartItem(
                        label: 'Emosional (9 butir)',
                        value: eval.emotionalScore.toDouble(),
                        maxValue: 36,
                        valueText: '${eval.emotionalScore}/36',
                        color: AppColors.teal700,
                      ),
                      BarChartItem(
                        label: 'Katastropik (5 butir)',
                        value: eval.catastrophicScore.toDouble(),
                        maxValue: 20,
                        valueText: '${eval.catastrophicScore}/20',
                        color: AppColors.rose600,
                      ),
                    ],
                  ),
                ],
              ],
              const SizedBox(height: 14),
              FilledButton.icon(
                onPressed: canSaveTinnitus ? _saveTinnitus : null,
                icon: const Icon(Icons.save_outlined),
                label: Text(
                  _hasTinnitus && answeredCount < 25
                      ? 'Lengkapi 25 Butir ($answeredCount/25)'
                      : 'Simpan & Lihat Hasil Tinnitus',
                ),
              ),
              if (_tinnitusStatus != null) ...[
                const SizedBox(height: 8),
                Text(_tinnitusStatus!, style: AppTypography.caption),
              ],
            ],
          ),
        ),
      ],
    );
  }

  String tinnitusSummaryHzLabel() => '$_tinnitusPitchHz Hz';

  Widget _buildHistoryCard() {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Riwayat Skrining Pendengaran',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 8),
          if (_pureToneHistory.isEmpty &&
              _dinHistory.isEmpty &&
              _tinnitusHistory.isEmpty)
            Text(
              'Belum ada riwayat skrining pendengaran.',
              style: AppTypography.caption,
            )
          else ...[
            for (final item in _pureToneHistory.take(4))
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  'Nada Murni · Kanan: ${(item.result['right_heard_hz'] as List?)?.length ?? 0}/7 · '
                  'Kiri: ${(item.result['left_heard_hz'] as List?)?.length ?? 0}/7 Hz',
                  style: AppTypography.bodyMedium,
                ),
                subtitle: Text(
                  item.measuredAt.toLocal().toString().substring(0, 16),
                  style: AppTypography.caption,
                ),
                trailing: IconButton(
                  tooltip: 'Hapus riwayat',
                  icon: const Icon(Icons.delete_outline_rounded),
                  onPressed: () async {
                    await widget.appState.deleteHealthMeasurement(item.id);
                    await _loadHistory();
                  },
                ),
              ),
            for (final item in _dinHistory.take(4))
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  'Tugas DIN eksploratif · skor internal ${item.result['indicative_score_0_100'] ?? '-'} / 100 · '
                  'SRT relatif aplikasi ${item.result['srt_rel_db'] ?? '-'} dB',
                  style: AppTypography.bodyMedium,
                ),
                subtitle: Text(
                  item.measuredAt.toLocal().toString().substring(0, 16),
                  style: AppTypography.caption,
                ),
                trailing: IconButton(
                  tooltip: 'Hapus riwayat',
                  icon: const Icon(Icons.delete_outline_rounded),
                  onPressed: () async {
                    await widget.appState.deleteHealthMeasurement(item.id);
                    await _loadHistory();
                  },
                ),
              ),
            for (final item in _tinnitusHistory.take(4))
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  item.result['has_tinnitus'] == true
                      ? 'Tinnitus & THI-25 · ${item.result['matched_hz'] ?? '-'} Hz · Skor ${item.result['thi_score'] ?? '-'}/100'
                      : 'Tinnitus · Tidak ada keluhan berdenging',
                  style: AppTypography.bodyMedium,
                ),
                subtitle: Text(
                  item.measuredAt.toLocal().toString().substring(0, 16),
                  style: AppTypography.caption,
                ),
                trailing: IconButton(
                  tooltip: 'Hapus riwayat',
                  icon: const Icon(Icons.delete_outline_rounded),
                  onPressed: () async {
                    await widget.appState.deleteHealthMeasurement(item.id);
                    await _loadHistory();
                  },
                ),
              ),
          ],
        ],
      ),
    );
  }
}
