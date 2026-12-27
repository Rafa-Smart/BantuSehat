import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/utils/uuid_v4.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/early_detection/hearing_answer_sheet.dart';
import '../../domain/services/early_detection/test_guides.dart';
import '../../domain/services/hearing_calibration.dart';
import '../../domain/services/hearing_interpretation.dart';
import '../../domain/services/hearing_screening_service.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/early_detection/test_guide_card.dart';
import '../widgets/healty_app_bar.dart';
import '../widgets/hearing/hearing_history_card.dart';
import '../widgets/hearing/pure_tone_active_view.dart';
import '../widgets/hearing/pure_tone_prepare_view.dart';
import '../widgets/hearing/pure_tone_result_view.dart';
import '../widgets/screening_flow_shell.dart';

/// Tes nada pendengaran (Modified Hughson-Westlake, tanpa kalibrasi dB HL):
/// 7 nada per telinga, koreksi kepekaan per nada (ISO 389-1), percobaan hening,
/// dan pengulangan 1000 Hz untuk memeriksa konsistensi. Setara hearing-screening-screen.tsx.
class HearingScreeningScreen extends StatefulWidget {
  final HealtyAppState appState;

  const HearingScreeningScreen({super.key, required this.appState});

  @override
  State<HearingScreeningScreen> createState() => _HearingScreeningScreenState();
}

class _HearingScreeningScreenState extends State<HearingScreeningScreen> {
  static const _audioChannel = MethodChannel('id.healty.mobile/audio_tone');

  Timer? _toneTimer;
  bool _headphoneConfirmed = false;
  bool _quietRoomConfirmed = false;
  String _stereoCheck =
      'unchecked'; // unchecked | right_ok | reversed | both_ears
  bool _started = false;
  late HughsonWestlakeEngine _engine;
  HughsonWestlakeEngine? _retest; // pengulangan 1000 Hz di akhir tes
  HughsonWestlakeSummary? _mainSummary;
  HearingConsistency? _consistency;
  HughsonWestlakeSummary? _summary;
  String? _measurementId;
  bool _playingTone = false;
  bool _saving = false;
  String? _saveError;
  List<HealthMeasurementEntity> _history = const [];

  @override
  void initState() {
    super.initState();
    _engine = HughsonWestlakeEngine(
      seed: DateTime.now().millisecondsSinceEpoch % 10000,
    );
    _loadHistory();
  }

  @override
  void dispose() {
    _toneTimer?.cancel();
    unawaited(_stopAudio(resetUi: false));
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'hearing_screening',
      );
      if (mounted) setState(() => _history = rows);
    } catch (_) {}
  }

  Future<void> _deleteHistory(String id) async {
    await widget.appState.deleteHealthMeasurement(id);
    await _loadHistory();
  }

  Future<void> _stopAudio({bool resetUi = true}) async {
    _toneTimer?.cancel();
    _toneTimer = null;
    if (resetUi && mounted && _playingTone) {
      setState(() => _playingTone = false);
    }
    try {
      await _audioChannel.invokeMethod('stopTone');
    } catch (_) {}
  }

  Future<void> _play({
    required int hz,
    required String ear,
    required double amplitude,
    required int durationMs,
  }) async {
    _toneTimer?.cancel();
    setState(() => _playingTone = true);
    try {
      await _audioChannel.invokeMethod('playTone', {
        'frequencyHz': hz,
        'ear': ear,
        'amplitude': amplitude,
        'durationMs': durationMs,
      });
    } catch (_) {}
    if (mounted) {
      _toneTimer = Timer(Duration(milliseconds: durationMs + 50), () {
        if (mounted) setState(() => _playingTone = false);
      });
    }
  }

  Future<void> _playStereoCheck() =>
      _play(hz: 1000, ear: 'right', amplitude: 0.12, durationMs: 700);

  HughsonWestlakeEngine get _activeEngine => _retest ?? _engine;

  Future<void> _playCurrent() async {
    final prompt = _activeEngine.currentPrompt;
    if (prompt.isCatchTrial) {
      // Percobaan hening: tampilan sama persis, tanpa bunyi.
      _toneTimer?.cancel();
      setState(() => _playingTone = true);
      try {
        await _audioChannel.invokeMethod('stopTone');
      } catch (_) {}
      if (mounted) {
        _toneTimer = Timer(const Duration(milliseconds: 850), () {
          if (mounted) setState(() => _playingTone = false);
        });
      }
      return;
    }
    await _play(
      hz: prompt.frequencyHz,
      ear: prompt.ear,
      amplitude: hearingToneAmplitude(prompt.frequencyHz, prompt.relativeDb),
      durationMs: 800,
    );
  }

  void _start() {
    unawaited(_stopAudio());
    setState(() {
      _started = true;
      _engine = HughsonWestlakeEngine(
        seed: DateTime.now().millisecondsSinceEpoch % 10000,
      );
      _retest = null;
      _mainSummary = null;
      _consistency = null;
      _summary = null;
      _measurementId = null;
      _saveError = null;
    });
  }

  Future<void> _answer(bool heard) async {
    await _stopAudio();
    final retest = _retest;
    if (retest != null) {
      retest.recordResponse(heard: heard);
      if (retest.isFinished) {
        await _finishRetest(retest);
      } else {
        setState(() {});
      }
      return;
    }
    _engine.recordResponse(heard: heard);
    if (!_engine.isFinished) {
      setState(() {});
      return;
    }
    setState(() {
      _mainSummary = _engine.summarize();
      _retest = HughsonWestlakeEngine(
        frequencies: const [1000],
        seed: DateTime.now().millisecondsSinceEpoch % 9973,
      );
    });
  }

  Future<void> _finishRetest(HughsonWestlakeEngine retest) async {
    final main = _mainSummary;
    if (main == null) return;
    final rs = retest.summarize();
    final check = compareRetest(
      main,
      rightRelDb: rs.rightThresholdRelDb[1000],
      leftRelDb: rs.leftThresholdRelDb[1000],
    );
    setState(() {
      _consistency = check;
      _summary = main;
    });
    await _save(main, check);
  }

  ReliabilityGrade _effectiveReliability(String code) {
    final base = switch (code) {
      'high' => ReliabilityGrade.high,
      'low' => ReliabilityGrade.low,
      _ => ReliabilityGrade.medium,
    };
    return (_stereoCheck != 'right_ok' && base == ReliabilityGrade.high)
        ? ReliabilityGrade.medium
        : base;
  }

  Future<void> _save(
    HughsonWestlakeSummary summary,
    HearingConsistency? check,
  ) async {
    final id = _measurementId ??= generateUuidV4();
    setState(() {
      _saving = true;
      _saveError = null;
    });
    final rel = _effectiveReliability(summary.reliabilityGrade);
    try {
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
            'right_threshold_rel_db': {
              for (final e in summary.rightThresholdRelDb.entries)
                '${e.key}': e.value,
            },
            'left_threshold_rel_db': {
              for (final e in summary.leftThresholdRelDb.entries)
                '${e.key}': e.value,
            },
            'catch_trials_total': summary.catchTrialsTotal,
            'catch_false_positives': summary.catchFalsePositives,
            'false_positive_rate': summary.falsePositiveRate,
            'asymmetric_alert': summary.asymmetricAlert,
            'calibrated': false,
            'answer_sheet': buildHearingAnswerSheet(summary, _engine.responses),
          },
          metadata: {
            'platform': 'android',
            'quiet_room_confirmed': _quietRoomConfirmed,
            'headphone_confirmed': _headphoneConfirmed,
            'stereo_check': _stereoCheck,
            'reliability_grade': reliabilityCode(rel),
            'retest_1000hz_consistent': check?.consistent,
            'level_correction': 'iso389-relative-to-1000hz',
          },
        ),
      );
      widget.appState.attachScanToJourney(
        tab: 'hearing_screening',
        label:
            'Tes nada: Kanan ${summary.rightHeardHz.length}/7, Kiri ${summary.leftHeardHz.length}/7 '
            '(Konsistensi ${reliabilityCode(rel)}${summary.asymmetricAlert ? ", beda kiri-kanan" : ""})',
      );
      await _loadHistory();
    } catch (e) {
      if (mounted) {
        setState(
          () => _saveError = e.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  ScreeningStage get _stage {
    if (!_started) return ScreeningStage.prepare;
    return _summary == null ? ScreeningStage.active : ScreeningStage.result;
  }

  Widget _body() {
    if (!_started) {
      return PureTonePrepareView(
        playingTone: _playingTone,
        stereoCheck: _stereoCheck,
        headphoneConfirmed: _headphoneConfirmed,
        quietRoomConfirmed: _quietRoomConfirmed,
        onPlayStereoCheck: _playStereoCheck,
        onStereoChanged: (v) => setState(() => _stereoCheck = v),
        onHeadphoneChanged: (v) => setState(() => _headphoneConfirmed = v),
        onQuietChanged: (v) => setState(() => _quietRoomConfirmed = v),
        onStart: _start,
      );
    }
    final summary = _summary;
    if (summary == null) {
      final engine = _activeEngine;
      return PureToneActiveView(
        ear: engine.currentPrompt.ear,
        retest: _retest != null,
        freqIndex: engine.freqIndex,
        totalFrequencies: _engine.totalFrequencies,
        progress: engine.progressFraction,
        playingTone: _playingTone,
        onPlay: _playCurrent,
        onAnswer: _answer,
      );
    }
    return PureToneResultView(
      summary: summary,
      consistency: _consistency,
      effectiveRel: _effectiveReliability(summary.reliabilityGrade),
      stereoOk: _stereoCheck == 'right_ok',
      saving: _saving,
      saveError: _saveError,
      measurementId: _measurementId,
      onRetrySave: () => _save(summary, _consistency),
      onRetake: _start,
      appState: widget.appState,
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: HealtyAppBar(
        title: 'Tes Nada Pendengaran',
        actions: const [ScreeningEvidenceButton(EvidenceTopic.hearing)],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 28),
        children: [
          ScreeningStageStepper(current: _stage, includePractice: false),
          const SizedBox(height: 14),
          TestGuideCard(
            id: TestGuideId.pureTone,
            compact: true,
            initiallyExpanded: !_started,
          ),
          const SizedBox(height: 14),
          _body(),
          const SizedBox(height: 18),
          HearingHistoryCard(items: _history, onDelete: _deleteHistory),
        ],
      ),
    );
  }
}
