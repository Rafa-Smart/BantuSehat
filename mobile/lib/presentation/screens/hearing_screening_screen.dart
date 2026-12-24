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
import '../widgets/hearing/din_result_view.dart';
import '../widgets/hearing/pure_tone_result_view.dart';
import '../widgets/hearing/tinnitus_result_view.dart';
import '../widgets/screening_flow_shell.dart';
import '../widgets/healty_app_bar.dart';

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
            'Tes nada: Kanan ${summary.rightHeardHz.length}/7, Kiri ${summary.leftHeardHz.length}/7 Hz '
            '(Konsistensi ${_reliabilityCode(effectiveRel)}${summary.asymmetricAlert ? ", beda kiri-kanan" : ""})',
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
            'Angka dalam bising: Skor ${summary.indicativeScore0To100}/100 · '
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
            ? 'Telinga berdenging: $_tinnitusPitchHz Hz ($_tinnitusEar, THI-25 ${eval.totalScore}/100 · ${eval.gradeLabel})'
            : 'Telinga berdenging: tidak ada keluhan',
      );
      await _loadHistory();
      if (mounted) {
        setState(
          () => _tinnitusStatus = 'Hasil tes telinga berdenging tersimpan.',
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
        title: 'Tes Pendengaran & Telinga Berdenging',
        actions: const [ScreeningEvidenceButton(EvidenceTopic.hearing)],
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
          'Tes Nada',
          Icons.graphic_eq_rounded,
        ),
        const SizedBox(width: 8),
        tabChip(
          HearingScreeningTab.digitsInNoise,
          'Angka dalam Bising',
          Icons.record_voice_over_rounded,
        ),
        const SizedBox(width: 8),
        tabChip(
          HearingScreeningTab.tinnitus,
          'Telinga Berdenging',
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
                  'Tes Nada Pendengaran (Hughson-Westlake)',
                  style: AppTypography.titleMedium,
                ),
                const SizedBox(height: 6),
                Text(
                  'Menguji 7 nada (250–8000 Hz) per telinga; volume turun saat terdengar dan naik saat tidak terdengar, '
                  'dengan beberapa percobaan hening agar tidak menebak. Volume tidak diukur dengan alat (bukan dB HL), '
                  'bukan tes pendengaran resmi (audiometri), dan bukan alat diagnosis.',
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
                  '1. Cek Earphone Kiri / Kanan',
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
                        : 'Cek Suara Telinga Kanan (1000 Hz)',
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
                      label: const Text('Terdengar di Kiri (Tertukar)'),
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
                    'Saya berada di ruangan yang cukup tenang',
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
            label: const Text('Mulai Tes Telinga Kanan'),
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
                  'Nada $freqStepNum/$totalFreqs',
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
                    'Volume: ${prompt.relativeDb.toStringAsFixed(0)} dB rel (tingkat ${prompt.levelIndex + 1}/7)',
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
              'Jawab jujur sesuai yang terdengar. Sebagian percobaan sengaja hening untuk mengecek jawaban.',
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
    return PureToneResultView(
      summary: summary,
      effectiveRel: _effectiveHwReliability(summary.reliabilityGrade),
      stereoOk: _stereoCheck == 'right_ok',
      saving: _hwSaving,
      saveError: _hwSaveError,
      measurementId: _hwMeasurementId,
      onRetrySave: () => _saveHwResult(summary),
      onRetake: _startHwTest,
      appState: widget.appState,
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
                  'Tes Angka dalam Bising (Digits-in-Noise)',
                  style: AppTypography.titleMedium,
                ),
                const SizedBox(height: 6),
                Text(
                  'Tes buatan BantuSehat: dengarkan 12 set berisi 3 angka Bahasa Indonesia di tengah suara bising yang berubah-ubah. Tes ini berbeda dari hearWHO dan belum diuji atau punya nilai acuan untuk Bahasa Indonesia.',
                  style: AppTypography.bodyMedium,
                ),
                const SizedBox(height: 8),
                Text(
                  'Catatan: memakai suara buatan perangkat dan suara bising yang volumenya tidak diukur alat. '
                  'Hasilnya lebih tahan terhadap beda earphone dibanding tes nada karena membandingkan suara angka dengan suara bising.',
                  style: AppTypography.caption,
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            onPressed: _startDinTest,
            icon: const Icon(Icons.record_voice_over_rounded),
            label: const Text('Mulai Tes Angka dalam Bising (12 Set)'),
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
                  'Set $trialNum / ${DigitsInNoiseSession.totalTrials}',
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
                    ? 'Memutar Bising + 3 Angka...'
                    : 'Putar Bising + 3 Angka',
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
    return DinResultView(
      summary: summary,
      saving: _dinSaving,
      saveError: _dinSaveError,
      measurementId: _dinMeasurementId,
      onRetrySave: () => _saveDinResult(summary),
      onRetake: _startDinTest,
      appState: widget.appState,
    );
  }

  Widget _buildTinnitusSection() {
    final eval = evaluateThi25(_thiAnswers);
    final answeredCount = _thiAnswers.length;

    if (_tinnitusDone) {
      return TinnitusResultView(
        eval: eval,
        hasTinnitus: _hasTinnitus,
        tinnitusEar: _tinnitusEar,
        tinnitusPitchHz: _tinnitusPitchHz,
        saving: _tinnitusSaving,
        saveError: _tinnitusSaveError,
        measurementId: _tinnitusMeasurementId,
        onRetrySave: _saveTinnitus,
        onRetake: () => setState(() {
          _tinnitusDone = false;
          _tinnitusMeasurementId = null;
          _tinnitusSaveError = null;
          _tinnitusStatus = null;
          _thiPage = 0;
          _thiAnswers.clear();
        }),
        appState: widget.appState,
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
                'Tes Telinga Berdenging & Kuesioner Dampak (THI-25)',
                style: AppTypography.titleMedium,
              ),
              const SizedBox(height: 6),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Telinga saya berdenging (tinnitus)'),
                value: _hasTinnitus,
                onChanged: (v) => setState(() => _hasTinnitus = v),
              ),
              if (_hasTinnitus) ...[
                const Divider(height: 18),
                Text(
                  '1. Cocokkan Nada Dengingan: $_tinnitusPitchHz Hz',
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
                  'Cek ulang: apakah nadanya setengah atau dua kali lipat?',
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
                      '2. Kuesioner Dampak (THI-25) · Halaman ${_thiPage + 1}/5',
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
                      'Terjawab $answeredCount/25 pertanyaan. Jawab semua 25 pertanyaan di semua halaman untuk melihat skor dan tingkat keparahannya.',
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
                    title: 'Skor per Bagian (Aktivitas · Perasaan · Reaksi Berat)',
                    items: [
                      BarChartItem(
                        label: 'Aktivitas Sehari-hari (11 pertanyaan)',
                        value: eval.functionalScore.toDouble(),
                        maxValue: 44,
                        valueText: '${eval.functionalScore}/44',
                        color: AppColors.sky600,
                      ),
                      BarChartItem(
                        label: 'Perasaan (9 pertanyaan)',
                        value: eval.emotionalScore.toDouble(),
                        maxValue: 36,
                        valueText: '${eval.emotionalScore}/36',
                        color: AppColors.teal700,
                      ),
                      BarChartItem(
                        label: 'Reaksi Berat (5 pertanyaan)',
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
                      ? 'Jawab Semua 25 Pertanyaan ($answeredCount/25)'
                      : 'Simpan & Lihat Hasil',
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

  Widget _buildHistoryCard() {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Riwayat Tes Pendengaran',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 8),
          if (_pureToneHistory.isEmpty &&
              _dinHistory.isEmpty &&
              _tinnitusHistory.isEmpty)
            Text(
              'Belum ada riwayat tes pendengaran.',
              style: AppTypography.caption,
            )
          else ...[
            for (final item in _pureToneHistory.take(4))
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  'Tes Nada · Kanan: ${(item.result['right_heard_hz'] as List?)?.length ?? 0}/7 · '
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
                  'Tes angka dalam bising (tes awal) · skor ${item.result['indicative_score_0_100'] ?? '-'} / 100 · '
                  'Batas dengar angka (SRT) ${item.result['srt_rel_db'] ?? '-'} dB',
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
                      ? 'Telinga Berdenging · ${item.result['matched_hz'] ?? '-'} Hz · Skor ${item.result['thi_score'] ?? '-'}/100'
                      : 'Telinga Berdenging · Tidak ada keluhan',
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
