import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/cognitive_screening_service.dart';
import '../../domain/services/cognitive_task_scoring.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/screening_charts.dart';
import '../widgets/early_detection/trace_gesture_surface.dart';
import '../widgets/screening_flow_shell.dart';
import '../widgets/healty_app_bar.dart';
import '../widgets/early_detection/test_guide_card.dart';
import '../../domain/services/early_detection/test_guides.dart';

enum CognitiveTaskType {
  reaction,
  recall,
  trail,
  tmtB,
  stroop,
  digitSpan,
  sdmt,
  clockDrawing,
}

class _CognitiveResultView {
  final String title;
  final IndicativeStatus status;
  final ReliabilityGrade reliability;
  final String reliabilityNote;
  final List<ScreeningMetricTile> metrics;
  final Widget? chart;
  final String interpretation;
  final String shareableSummary;

  const _CognitiveResultView({
    required this.title,
    required this.status,
    required this.reliability,
    required this.reliabilityNote,
    required this.metrics,
    this.chart,
    required this.interpretation,
    required this.shareableSummary,
  });
}

/// Suite skrining & pemantauan kognitif non-diagnostik (8 tugas berstandar riset):
/// PVT Reaksi, Memori 5 Kata, TMT-A Spasial (15), TMT-B Spasial (16) + Rasio B/A,
/// Stroop 24 Trial (Netral/Kongruen/Inkongruen), WAIS Digit Span, SDMT 9-Simbol 90s,
/// dan Digital Clock Drawing (kinematika + Rubrik Shulman 5-poin).
class CognitiveScreeningScreen extends StatefulWidget {
  final HealtyAppState appState;

  final CognitiveTaskType initialTask;

  const CognitiveScreeningScreen({
    super.key,
    required this.appState,
    this.initialTask = CognitiveTaskType.reaction,
  });

  @override
  State<CognitiveScreeningScreen> createState() =>
      _CognitiveScreeningScreenState();
}

class _CognitiveScreeningScreenState extends State<CognitiveScreeningScreen> {
  late CognitiveTaskType _selectedTask = widget.initialTask;
  bool _ageConfirmed = false;
  String _ageBracket = '18-29';
  String _educationLevel = 'tinggi';

  bool _saving = false;
  String? _saveError;
  _CognitiveResultView? _resultView;
  String? _lastMeasurementId;
  String? _lastTask;
  Map<String, dynamic>? _lastResultPayload;
  String? _lastReliabilityGrade;
  List<HealthMeasurementEntity> _history = const [];
  final math.Random _rng = math.Random();

  // --- 1. PVT Reaction state (2 practice + 10 scored) ---
  static const int _pvtPracticeTarget = 2;
  static const int _pvtScoredTarget = 10;
  bool _pvtActive = false;
  bool _pvtPracticeMode = false;
  bool _pvtReady = false;
  bool _pvtTooEarly = false;
  int _pvtPracticeDone = 0;
  int _pvtFalseStarts = 0;
  DateTime? _pvtStimulusAt;
  Timer? _pvtTimer;
  final List<int> _pvtSamples = [];

  // --- 2. 5-Word Delayed Recall ---
  int _recallSetIdx = 0;
  int _recallStep = 0; // 0 idle, 1 memorize, 2 distract, 3 recall
  int _recallMathIdx = 0;
  int _recallMathCorrect = 0;
  final TextEditingController _freeRecallCtrl = TextEditingController();
  final Set<String> _pickedWords = {};
  List<String> _recognitionPool = const [];

  // --- 3 & 4. 2D Spatial TMT-A (15) & TMT-B (16) ---
  bool _tmtActive = false;
  bool _tmtPractice = false;
  bool _tmtIsPartB = false;
  List<String> _tmtTargetSeq = const [];
  List<SpatialTrailNode> _tmtNodes = const [];
  int _tmtNextIdx = 0;
  int _tmtErrors = 0;
  DateTime? _tmtStartAt;
  DateTime? _tmtLastTapAt;
  int _tmtMaxHesitationMs = 0;
  int? _lastTmtAMs;

  // --- 5. Stroop (4 practice + 24 balanced trials) ---
  static const _stroopColors = <(String label, Color color)>[
    ('MERAH', Color(0xFFDC2626)),
    ('HIJAU', Color(0xFF16A34A)),
    ('BIRU', Color(0xFF2563EB)),
    ('KUNING', Color(0xFFCA8A04)),
  ];
  bool _stroopActive = false;
  bool _stroopPractice = false;
  List<StroopTrialSpec> _stroopTrials = const [];
  int _stroopIdx = 0;
  DateTime? _stroopShownAt;
  final List<int> _stroopNeutRts = [];
  final List<int> _stroopCongRts = [];
  final List<int> _stroopIncongRts = [];
  int _stroopCorrect = 0;

  // --- 6. WAIS Digit Span (sequential 1 digit/sec + keypad) ---
  bool _digitActive = false;
  late DigitSpanEngine _digitEngine;
  bool _digitShowing = false;
  int _digitRevealPos = -1;
  String _digitInput = '';
  Timer? _digitTimer;

  // --- 7. SDMT (9 symbols, optional 6-item practice + 90s scored) ---
  bool _sdmtActive = false;
  bool _sdmtPractice = false;
  int _sdmtPracticeDone = 0;
  int _sdmtRemainingSec = 90;
  int _sdmtCurrentSymIdx = 0;
  int _sdmtCorrect = 0;
  int _sdmtAttempts = 0;
  final List<int> _sdmtSegmentCorrect = [0, 0, 0]; // 0-30s, 30-60s, 60-90s
  Timer? _sdmtTimer;

  // --- 8. Digital Clock Drawing (strokes with timestamps + Shulman 5-point rubric) ---
  final List<List<ClockStrokePoint>> _clockStrokes = [];
  final Set<int> _clockRubricChecked = {};

  @override
  void initState() {
    super.initState();
    _digitEngine = DigitSpanEngine(seed: _rng.nextInt(10000));
    _loadHistory();
  }

  @override
  void dispose() {
    _pvtTimer?.cancel();
    _digitTimer?.cancel();
    _sdmtTimer?.cancel();
    _freeRecallCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'cognitive_screening',
      );
      if (mounted) setState(() => _history = rows);
    } catch (_) {}
  }

  Future<void> _persistCognitivePayload({
    required String id,
    required String task,
    required Map<String, dynamic> result,
    required String reliabilityGrade,
    required _CognitiveResultView view,
  }) async {
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: 'cognitive_screening',
          sourceType: 'cognitive_task_response',
          measuredAt: DateTime.now().toUtc(),
          qualityStatus: 'indicative',
          protocolVersion: 'cognitive-non-diagnostic-2.0',
          algorithmVersion: 'cognitive-suite-2.0',
          result: {'task': task, ...result},
          metadata: {
            'platform': 'android',
            'age_confirmed': _ageConfirmed,
            'age_bracket': _ageBracket,
            'education_level': _educationLevel,
            'reliability_grade': reliabilityGrade,
            'non_diagnostic': true,
          },
        ),
      );
      widget.appState.attachScanToJourney(
        tab: 'cognitive_$task',
        label:
            '${view.title}: ${view.metrics.map((m) => "${m.label} ${m.value}").take(2).join(", ")}',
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

  Future<void> _saveCognitiveResult({
    required String task,
    required Map<String, dynamic> result,
    required String reliabilityGrade,
    required _CognitiveResultView view,
  }) async {
    final id = generateUuidV4();
    _lastMeasurementId = id;
    _lastTask = task;
    _lastResultPayload = Map<String, dynamic>.from(result);
    _lastReliabilityGrade = reliabilityGrade;
    setState(() {
      _saving = true;
      _saveError = null;
      _resultView = view;
    });
    await _persistCognitivePayload(
      id: id,
      task: task,
      result: result,
      reliabilityGrade: reliabilityGrade,
      view: view,
    );
  }

  Future<void> _retrySaveLastResult() async {
    final view = _resultView;
    final task = _lastTask;
    final result = _lastResultPayload;
    final rel = _lastReliabilityGrade;
    if (view == null || task == null || result == null || rel == null) return;
    final id = _lastMeasurementId ??= generateUuidV4();
    setState(() {
      _saving = true;
      _saveError = null;
    });
    await _persistCognitivePayload(
      id: id,
      task: task,
      result: result,
      reliabilityGrade: rel,
      view: view,
    );
  }

  void _resetForRetake() {
    _stopAllRunningTasks();
    _freeRecallCtrl.clear();
    setState(() {
      _resultView = null;
      _saveError = null;
      _lastMeasurementId = null;
      _lastTask = null;
      _lastResultPayload = null;
      _lastReliabilityGrade = null;
      _pickedWords.clear();
      if (_selectedTask == CognitiveTaskType.clockDrawing) {
        _clockStrokes.clear();
        _clockRubricChecked.clear();
      }
    });
  }

  void _stopAllRunningTasks() {
    _pvtTimer?.cancel();
    _digitTimer?.cancel();
    _sdmtTimer?.cancel();
    _pvtActive = false;
    _recallStep = 0;
    _tmtActive = false;
    _stroopActive = false;
    _digitActive = false;
    _sdmtActive = false;
  }

  // ==================== 1. PVT REACTION ====================
  void _startPvt({bool withPractice = true}) {
    _stopAllRunningTasks();
    setState(() {
      _pvtActive = true;
      _pvtPracticeMode = withPractice;
      _pvtPracticeDone = 0;
      _pvtFalseStarts = 0;
      _pvtReady = false;
      _pvtTooEarly = false;
      _pvtSamples.clear();
      _resultView = null;
    });
    _schedulePvtStimulus();
  }

  void _schedulePvtStimulus() {
    _pvtTimer?.cancel();
    final waitMs = 1500 + _rng.nextInt(3000); // 1.5s .. 4.5s clinical ISI
    _pvtTimer = Timer(Duration(milliseconds: waitMs), () {
      if (!mounted || !_pvtActive) return;
      setState(() {
        _pvtReady = true;
        _pvtTooEarly = false;
        _pvtStimulusAt = DateTime.now();
      });
    });
  }

  Future<void> _tapPvt() async {
    if (!_pvtActive) return;
    if (!_pvtReady) {
      setState(() {
        _pvtTooEarly = true;
        if (!_pvtPracticeMode) _pvtFalseStarts++;
      });
      _schedulePvtStimulus();
      return;
    }
    final rt = DateTime.now()
        .difference(_pvtStimulusAt ?? DateTime.now())
        .inMilliseconds
        .clamp(100, 3000);
    if (_pvtPracticeMode) {
      _pvtPracticeDone++;
      if (_pvtPracticeDone >= _pvtPracticeTarget) {
        setState(() {
          _pvtPracticeMode = false;
          _pvtReady = false;
        });
      } else {
        setState(() => _pvtReady = false);
      }
      _schedulePvtStimulus();
      return;
    }

    _pvtSamples.add(rt);
    if (_pvtSamples.length < _pvtScoredTarget) {
      setState(() => _pvtReady = false);
      _schedulePvtStimulus();
      return;
    }

    _pvtTimer?.cancel();
    setState(() {
      _pvtActive = false;
      _pvtReady = false;
    });
    final (:median, :iqr, :lapses, :rel) = scorePvt(
      _pvtSamples,
      _pvtFalseStarts,
    );

    await _saveCognitiveResult(
      task: 'reaction',
      reliabilityGrade: rel,
      result: {
        'median_ms': median,
        'iqr_ms': iqr,
        'lapses': lapses,
        'false_starts': _pvtFalseStarts,
        'trials': _pvtSamples.length,
        'samples_ms': List<int>.from(_pvtSamples),
      },
      view: _CognitiveResultView(
        title: 'Hasil Tes Kecepatan Reaksi',
        status: lapses >= 3
            ? IndicativeStatus.monitor
            : IndicativeStatus.normal,
        reliability: _mapRel(rel),
        reliabilityNote:
            'Terlalu cepat: $_pvtFalseStarts · jeda acak 1,5–4,5 detik',
        metrics: [
          ScreeningMetricTile(
            label: 'Waktu Reaksi (Median)',
            value: '$median ms',
            sublabel: '10 percobaan',
          ),
          ScreeningMetricTile(
            label: 'Sebaran (IQR)',
            value: '$iqr ms',
            sublabel: 'Makin kecil makin stabil',
          ),
          ScreeningMetricTile(
            label: 'Reaksi Lambat (≥500 ms)',
            value: '$lapses',
            accentColor: lapses >= 3
                ? AppColors.triageYellow
                : AppColors.triageGreen,
          ),
        ],
        chart: SparklineTrendChart(
          title: 'Waktu Reaksi Tiap Percobaan (ms)',
          values: _pvtSamples.map((e) => e.toDouble()).toList(),
          unit: 'ms',
          color: AppColors.sky600,
        ),
        interpretation: summarizeReaction(
          median,
          lapses,
          _pvtSamples.length,
          falseStarts: _pvtFalseStarts,
        ),
        shareableSummary:
            'BantuSehat · Tes kecepatan reaksi (PVT): median $median ms, sebaran $iqr ms, reaksi lambat $lapses/10',
      ),
    );
  }

  // ==================== 2. 5-WORD DELAYED RECALL ====================
  void _startRecall() {
    _stopAllRunningTasks();
    final nextSet = _rng.nextInt(recallWordSets.length);
    final pool = List<String>.from(
      recallWordSets[nextSet].allRecognitionOptions,
    )..shuffle(_rng);
    _freeRecallCtrl.clear();
    setState(() {
      _recallSetIdx = nextSet;
      _recallStep = 1;
      _recallMathIdx = 0;
      _recallMathCorrect = 0;
      _pickedWords.clear();
      _recognitionPool = pool;
      _resultView = null;
    });
  }

  void _answerRecallMath(int chosen) {
    final currentSet = recallWordSets[_recallSetIdx];
    final q = currentSet.mathDistractors[_recallMathIdx];
    if (chosen == q.answer) _recallMathCorrect++;
    if (_recallMathIdx + 1 < currentSet.mathDistractors.length) {
      setState(() => _recallMathIdx++);
    } else {
      setState(() => _recallStep = 3);
    }
  }

  Future<void> _finishRecall() async {
    final currentSet = recallWordSets[_recallSetIdx];
    final (
      :freeHits,
      :recogHits,
      :falseAlarms,
      :netRecognition,
      best: combinedRecalled,
      :rel,
    ) = scoreRecall(
      currentSet.targets,
      _freeRecallCtrl.text,
      _pickedWords.toList(),
      _recallMathCorrect,
    );

    setState(() => _recallStep = 0);
    await _saveCognitiveResult(
      task: 'recall',
      reliabilityGrade: rel,
      result: {
        'words_recalled': combinedRecalled,
        'words_total': currentSet.targets.length,
        'free_recalled': freeHits,
        'recognition_recalled': recogHits,
        'false_alarms': falseAlarms,
        'math_distractor_correct': _recallMathCorrect,
        'word_set_index': _recallSetIdx,
      },
      view: _CognitiveResultView(
        title: 'Hasil Tes Ingat 5 Kata',
        status: combinedRecalled >= 4
            ? IndicativeStatus.normal
            : (combinedRecalled >= 3
                  ? IndicativeStatus.monitor
                  : IndicativeStatus.consult),
        reliability: _mapRel(rel),
        reliabilityNote:
            'Soal hitung benar: $_recallMathCorrect/3 · Pengecoh dipilih: $falseAlarms · Set kata #${_recallSetIdx + 1}',
        metrics: [
          ScreeningMetricTile(
            label: 'Diingat Sendiri',
            value: '$freeHits/5',
            sublabel: 'Ketik mandiri',
          ),
          ScreeningMetricTile(
            label: 'Dikenali Kembali',
            value: '$netRecognition/5',
            sublabel: '$recogHits benar · $falseAlarms pengecoh',
          ),
          ScreeningMetricTile(
            label: 'Skor Efektif',
            value: '$combinedRecalled/5',
            accentColor: combinedRecalled >= 4
                ? AppColors.triageGreen
                : AppColors.triageYellow,
          ),
        ],
        interpretation: summarizeRecall(
          combinedRecalled,
          currentSet.targets.length,
          freeRecalled: freeHits,
        ),
        shareableSummary:
            'BantuSehat · Ingat 5 kata: diingat sendiri $freeHits/5, dikenali $recogHits/5 (pengecoh dipilih $falseAlarms)',
      ),
    );
  }

  // ==================== 3 & 4. 2D SPATIAL TMT-A & TMT-B ====================
  void _startTmt({required bool isPartB, bool practice = false}) {
    _stopAllRunningTasks();
    final seq = practice
        ? (isPartB ? const ['1', 'A', '2', 'B'] : const ['1', '2', '3', '4'])
        : (isPartB ? tmtBSequence16 : tmtASequence15);
    setState(() {
      _tmtActive = true;
      _tmtPractice = practice;
      _tmtIsPartB = isPartB;
      _tmtTargetSeq = seq;
      _tmtNodes = generateSpatialTrailNodes(seq, _rng.nextInt(100000));
      _tmtNextIdx = 0;
      _tmtErrors = 0;
      _tmtStartAt = DateTime.now();
      _tmtLastTapAt = DateTime.now();
      _tmtMaxHesitationMs = 0;
      _resultView = null;
    });
  }

  Future<void> _tapTmtNode(String label) async {
    if (!_tmtActive || _tmtNextIdx >= _tmtTargetSeq.length) return;
    final expected = _tmtTargetSeq[_tmtNextIdx];
    if (label != expected) {
      setState(() => _tmtErrors++);
      return;
    }

    final now = DateTime.now();
    if (_tmtLastTapAt != null) {
      final delta = now.difference(_tmtLastTapAt!).inMilliseconds;
      if (delta > _tmtMaxHesitationMs) _tmtMaxHesitationMs = delta;
    }
    _tmtLastTapAt = now;

    if (_tmtNextIdx + 1 < _tmtTargetSeq.length) {
      setState(() => _tmtNextIdx++);
      return;
    }

    if (_tmtPractice) {
      // Seamlessly launch scored 15/16-node spatial run after practice
      _startTmt(isPartB: _tmtIsPartB, practice: false);
      return;
    }

    final elapsedMs = trailElapsedMs(
      now.millisecondsSinceEpoch,
      (_tmtStartAt ?? now).millisecondsSinceEpoch,
    );
    final isB = _tmtIsPartB;
    final errors = _tmtErrors;
    final maxH = _tmtMaxHesitationMs;
    if (!isB) _lastTmtAMs = elapsedMs;
    final (:ratioBA, :rel, :tmtNormal) = scoreTrailMaking(
      elapsedMs,
      isPartB: isB,
      lastTmtAMs: _lastTmtAMs,
      errors: errors,
    );

    setState(() => _tmtActive = false);

    await _saveCognitiveResult(
      task: isB ? 'tmt_b' : 'trail',
      reliabilityGrade: rel,
      result: {
        'completion_ms': elapsedMs,
        'errors': errors,
        'items': _tmtTargetSeq.length,
        'max_hesitation_ms': maxH,
        'tmt_b_to_a_ratio': ?ratioBA,
      },
      view: _CognitiveResultView(
        title: isB
            ? 'Hasil Tes Sambung Titik B (16 Titik)'
            : 'Hasil Tes Sambung Titik A (15 Titik)',
        status: tmtNormal ? IndicativeStatus.normal : IndicativeStatus.monitor,
        reliability: _mapRel(rel),
        reliabilityNote:
            'Jeda terlama antar titik: ${(maxH / 1000).toStringAsFixed(1)} dtk',
        metrics: [
          ScreeningMetricTile(
            label: 'Waktu Selesai',
            value: '${(elapsedMs / 1000).toStringAsFixed(1)} dtk',
            sublabel: '${_tmtTargetSeq.length} titik',
          ),
          ScreeningMetricTile(
            label: 'Salah Ketuk',
            value: '$errors',
            accentColor: errors == 0
                ? AppColors.triageGreen
                : AppColors.triageYellow,
          ),
          if (ratioBA != null)
            ScreeningMetricTile(
              label: 'Rasio Titik B/A (TMT)',
              value: '${ratioBA.toStringAsFixed(2)}×',
              sublabel: 'Kelincahan berpikir',
            ),
        ],
        interpretation: isB
            ? summarizeTmtB(elapsedMs, errors, itemCount: _tmtTargetSeq.length)
            : summarizeTrail(
                elapsedMs,
                errors,
                itemCount: _tmtTargetSeq.length,
              ),
        shareableSummary:
            'BantuSehat · ${isB ? "TMT-B" : "TMT-A"} (sambung titik): ${(elapsedMs / 1000).toStringAsFixed(1)} dtk, $errors salah ketuk${ratioBA != null ? ", rasio B/A $ratioBA" : ""}',
      ),
    );
  }

  // ==================== 5. STROOP (4 PRACTICE + 24 BALANCED) ====================
  void _startStroop({bool withPractice = true}) {
    _stopAllRunningTasks();
    final trials = withPractice
        ? buildStroopTrials(
            seed: _rng.nextInt(10000),
            perCondition: 1,
          ).take(3).toList()
        : buildStroopTrials(seed: _rng.nextInt(10000), perCondition: 8);
    setState(() {
      _stroopActive = true;
      _stroopPractice = withPractice;
      _stroopTrials = trials;
      _stroopIdx = 0;
      _stroopShownAt = DateTime.now();
      _stroopNeutRts.clear();
      _stroopCongRts.clear();
      _stroopIncongRts.clear();
      _stroopCorrect = 0;
      _resultView = null;
    });
  }

  Future<void> _answerStroop(int chosenInk) async {
    if (!_stroopActive || _stroopIdx >= _stroopTrials.length) return;
    final trial = _stroopTrials[_stroopIdx];
    final rt = DateTime.now()
        .difference(_stroopShownAt ?? DateTime.now())
        .inMilliseconds
        .clamp(120, 4500);
    if (!_stroopPractice && chosenInk == trial.inkIndex) {
      _stroopCorrect++;
      switch (trial.condition) {
        case StroopCondition.neutral:
          _stroopNeutRts.add(rt);
        case StroopCondition.congruent:
          _stroopCongRts.add(rt);
        case StroopCondition.incongruent:
          _stroopIncongRts.add(rt);
      }
    }

    if (_stroopIdx + 1 < _stroopTrials.length) {
      setState(() {
        _stroopIdx++;
        _stroopShownAt = DateTime.now();
      });
      return;
    }

    if (_stroopPractice) {
      _startStroop(withPractice: false);
      return;
    }

    setState(() => _stroopActive = false);
    final summary = summarizeStroop(
      neutralRtsMs: _stroopNeutRts,
      congruentRtsMs: _stroopCongRts,
      incongruentRtsMs: _stroopIncongRts,
      correctCount: _stroopCorrect,
      totalTrials: _stroopTrials.length,
    );
    final maxBar = math
        .max(
          1000,
          math.max(
            summary.neutralMedianMs,
            math.max(summary.congruentMedianMs, summary.incongruentMedianMs),
          ),
        )
        .toDouble();

    await _saveCognitiveResult(
      task: 'stroop',
      reliabilityGrade: summary.reliabilityGrade,
      result: {
        'neutral_median_ms': summary.neutralMedianMs,
        'congruent_median_ms': summary.congruentMedianMs,
        'incongruent_median_ms': summary.incongruentMedianMs,
        'interference_ms': summary.interferenceMs,
        'accuracy_pct': summary.accuracyPct,
        'trials': _stroopTrials.length,
      },
      view: _CognitiveResultView(
        title: 'Hasil Tes Warna & Kata (Stroop)',
        status: summary.accuracyPct >= 75
            ? IndicativeStatus.normal
            : IndicativeStatus.monitor,
        reliability: _mapRel(summary.reliabilityGrade),
        reliabilityNote:
            'Akurasi ${summary.accuracyPct}% (8 netral · 8 cocok · 8 berbeda)',
        metrics: [
          ScreeningMetricTile(
            label: 'Selisih Waktu (Interferensi)',
            value:
                '${summary.interferenceMs >= 0 ? "+" : ""}${summary.interferenceMs} ms',
            sublabel: 'Saat berbeda − saat cocok',
          ),
          ScreeningMetricTile(
            label: 'Akurasi',
            value: '${summary.accuracyPct}%',
          ),
          ScreeningMetricTile(
            label: 'Waktu Saat Berbeda (Median)',
            value: '${summary.incongruentMedianMs} ms',
          ),
        ],
        chart: BarComparisonChart(
          title: 'Waktu Reaksi Tengah per Jenis Soal (ms)',
          items: [
            BarChartItem(
              label: 'Netral (XXXX)',
              value: summary.neutralMedianMs.toDouble(),
              maxValue: maxBar,
              valueText: '${summary.neutralMedianMs} ms',
              color: AppColors.sky600,
            ),
            BarChartItem(
              label: 'Cocok (Kongruen)',
              value: summary.congruentMedianMs.toDouble(),
              maxValue: maxBar,
              valueText: '${summary.congruentMedianMs} ms',
              color: AppColors.triageGreen,
            ),
            BarChartItem(
              label: 'Berbeda (Inkongruen)',
              value: summary.incongruentMedianMs.toDouble(),
              maxValue: maxBar,
              valueText: '${summary.incongruentMedianMs} ms',
              color: AppColors.rose600,
            ),
          ],
        ),
        interpretation:
            'Saat warna dan kata berbeda, Anda butuh tambahan waktu ${summary.interferenceMs} ms dengan akurasi ${summary.accuracyPct}%. '
            'Ini menggambarkan kemampuan menahan reaksi spontan, bukan diagnosis.',
        shareableSummary:
            'BantuSehat · Tes warna & kata (Stroop): selisih waktu ${summary.interferenceMs} ms, ketepatan ${summary.accuracyPct}%',
      ),
    );
  }

  // ==================== 6. WAIS DIGIT SPAN (SEQUENTIAL + KEYPAD) ====================
  void _startDigitSpan() {
    _stopAllRunningTasks();
    _digitEngine = DigitSpanEngine(seed: _rng.nextInt(100000));
    setState(() {
      _digitActive = true;
      _digitInput = '';
      _resultView = null;
    });
    _playDigitSequence();
  }

  void _playDigitSequence() {
    _digitTimer?.cancel();
    setState(() {
      _digitShowing = true;
      _digitRevealPos = 0;
      _digitInput = '';
    });
    final seqLen = _digitEngine.currentSequence.length;
    _digitTimer = Timer.periodic(const Duration(milliseconds: 950), (timer) {
      if (!mounted || !_digitActive) {
        timer.cancel();
        return;
      }
      if (_digitRevealPos + 1 < seqLen) {
        setState(() => _digitRevealPos++);
      } else {
        timer.cancel();
        setState(() {
          _digitShowing = false;
          _digitRevealPos = -1;
        });
      }
    });
  }

  Future<void> _submitDigitSpan() async {
    if (_digitShowing || _digitInput.isEmpty) return;
    _digitEngine.submit(_digitInput);
    _digitInput = '';
    if (_digitEngine.finished) {
      setState(() => _digitActive = false);
      final fwd = _digitEngine.maxForward;
      final bwd = _digitEngine.maxBackward;
      final pts = _digitEngine.totalPoints;
      await _saveCognitiveResult(
        task: 'digit_span',
        reliabilityGrade: 'high',
        result: {'max_forward': fwd, 'max_backward': bwd, 'total_points': pts},
        view: _CognitiveResultView(
          title: 'Hasil Tes Ingat Angka',
          status: (fwd >= 5 && bwd >= 3)
              ? IndicativeStatus.normal
              : IndicativeStatus.monitor,
          reliability: ReliabilityGrade.high,
          reliabilityNote:
              '2 kali coba per jumlah angka (berhenti bila keduanya salah)',
          metrics: [
            ScreeningMetricTile(
              label: 'Angka Maju',
              value: '$fwd digit',
              sublabel: 'Ingatan jangka pendek',
            ),
            ScreeningMetricTile(
              label: 'Angka Mundur',
              value: '$bwd digit',
              sublabel: 'Ingatan kerja',
            ),
            ScreeningMetricTile(label: 'Total Poin', value: '$pts'),
          ],
          interpretation:
              'Anda bisa mengingat hingga $fwd angka maju dan $bwd angka mundur (total $pts percobaan benar). '
              'Ini memantau ingatan kerja, bukan diagnosis.',
          shareableSummary:
              'BantuSehat · Ingat angka (Digit Span): maju $fwd digit, mundur $bwd digit ($pts poin)',
        ),
      );
    } else {
      _playDigitSequence();
    }
  }

  // ==================== 7. SDMT (9 SYMBOLS, 90 SECONDS) ====================
  void _startSdmt({bool practice = false}) {
    _stopAllRunningTasks();
    setState(() {
      _sdmtActive = true;
      _sdmtPractice = practice;
      _sdmtPracticeDone = 0;
      _sdmtRemainingSec = 90;
      _sdmtCurrentSymIdx = _rng.nextInt(sdmtSymbols9.length);
      _sdmtCorrect = 0;
      _sdmtAttempts = 0;
      _sdmtSegmentCorrect[0] = 0;
      _sdmtSegmentCorrect[1] = 0;
      _sdmtSegmentCorrect[2] = 0;
      _resultView = null;
    });
    if (!practice) {
      _sdmtTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
        if (!mounted || !_sdmtActive) {
          timer.cancel();
          return;
        }
        if (_sdmtRemainingSec <= 1) {
          timer.cancel();
          _finishSdmt();
        } else {
          setState(() => _sdmtRemainingSec--);
        }
      });
    }
  }

  void _answerSdmt(int digit1To9) {
    if (!_sdmtActive) return;
    if (_sdmtPractice) {
      _sdmtPracticeDone++;
      if (_sdmtPracticeDone >= 6) {
        _startSdmt(practice: false);
      } else {
        setState(() => _sdmtCurrentSymIdx = _rng.nextInt(sdmtSymbols9.length));
      }
      return;
    }

    _sdmtAttempts++;
    if (digit1To9 == _sdmtCurrentSymIdx + 1) {
      _sdmtCorrect++;
      _sdmtSegmentCorrect[sdmtSegmentIndex(_sdmtRemainingSec)]++;
    }
    setState(() => _sdmtCurrentSymIdx = _rng.nextInt(sdmtSymbols9.length));
  }

  Future<void> _finishSdmt() async {
    _sdmtTimer?.cancel();
    setState(() => _sdmtActive = false);
    final (:acc, :rel) = scoreSdmt(_sdmtCorrect, _sdmtAttempts);
    final maxSeg = math
        .max(10, _sdmtSegmentCorrect.reduce(math.max))
        .toDouble();

    await _saveCognitiveResult(
      task: 'sdmt',
      reliabilityGrade: rel,
      result: {
        'correct_count': _sdmtCorrect,
        'attempts': _sdmtAttempts,
        'accuracy_pct': acc,
        'duration_sec': 90,
        'segment_30s_counts': List<int>.from(_sdmtSegmentCorrect),
      },
      view: _CognitiveResultView(
        title: 'Hasil Tes Cocokkan Simbol (90 Detik)',
        status: (_sdmtCorrect >= 35 && acc >= 75)
            ? IndicativeStatus.normal
            : IndicativeStatus.monitor,
        reliability: _mapRel(rel),
        reliabilityNote:
            'Akurasi $acc% ($_sdmtCorrect/$_sdmtAttempts cocok dalam 90 detik)',
        metrics: [
          ScreeningMetricTile(
            label: 'Skor Benar',
            value: '$_sdmtCorrect',
            sublabel: '90 detik',
          ),
          ScreeningMetricTile(label: 'Akurasi', value: '$acc%'),
          ScreeningMetricTile(
            label: 'Kecepatan/Menit',
            value: '${(_sdmtCorrect * 60 / 90).round()}/mnt',
          ),
        ],
        chart: BarComparisonChart(
          title: 'Kecepatan Berpikir per 30 Detik',
          items: [
            BarChartItem(
              label: '0–30 detik',
              value: _sdmtSegmentCorrect[0].toDouble(),
              maxValue: maxSeg,
              valueText: '${_sdmtSegmentCorrect[0]} benar',
              color: AppColors.sky600,
            ),
            BarChartItem(
              label: '30–60 detik',
              value: _sdmtSegmentCorrect[1].toDouble(),
              maxValue: maxSeg,
              valueText: '${_sdmtSegmentCorrect[1]} benar',
              color: AppColors.teal700,
            ),
            BarChartItem(
              label: '60–90 detik',
              value: _sdmtSegmentCorrect[2].toDouble(),
              maxValue: maxSeg,
              valueText: '${_sdmtSegmentCorrect[2]} benar',
              color: AppColors.navy700,
            ),
          ],
        ),
        interpretation:
            'Anda mencocokkan $_sdmtCorrect simbol benar dalam 90 detik (ketepatan $acc%). '
            'Bandingkan dari waktu ke waktu untuk memantau kecepatan berpikir Anda.',
        shareableSummary:
            'BantuSehat · Cocokkan simbol (SDMT 90 detik): $_sdmtCorrect benar (ketepatan $acc%, segmen ${_sdmtSegmentCorrect.join("/")})',
      ),
    );
  }

  // ==================== 8. DIGITAL CLOCK DRAWING ====================
  Future<void> _saveClockDrawing() async {
    if (_clockStrokes.isEmpty) return;
    final kin = analyzeClockDrawing(strokes: _clockStrokes, canvasSize: 270);
    if (kin.strokeCount == 0) {
      setState(
        () => _saveError = 'Buat minimal satu goresan garis pada kanvas jam (bukan hanya ketukan titik).',
      );
      return;
    }
    final rubricScore = _clockRubricChecked.length;
    final rel = kin.strokeCount >= 6 ? 'high' : 'medium';

    await _saveCognitiveResult(
      task: 'clock_drawing',
      reliabilityGrade: rel,
      result: {
        'stroke_count': kin.strokeCount,
        'completion_ms': kin.completionMs,
        'ink_time_ratio': kin.inkTimeRatio,
        'max_hesitation_ms': kin.maxHesitationMs,
        'quadrant_coverage': kin.quadrantCoverage,
        'contour_circularity': kin.contourCircularity,
        'rubric_score': rubricScore,
      },
      view: _CognitiveResultView(
        title: 'Hasil Tes Menggambar Jam',
        status: (rubricScore >= 4 && kin.quadrantCoverage >= 4)
            ? IndicativeStatus.normal
            : IndicativeStatus.monitor,
        reliability: _mapRel(rel),
        reliabilityNote:
            'Nilai Shulman (dinilai sendiri): $rubricScore/5 kriteria',
        metrics: [
          ScreeningMetricTile(
            label: 'Nilai Gambar (Shulman)',
            value: '$rubricScore/5',
          ),
          ScreeningMetricTile(
            label: 'Kebulatan',
            value: '${(kin.contourCircularity * 100).round()}%',
            sublabel: 'Bentuk lingkaran',
          ),
          ScreeningMetricTile(
            label: 'Bagian Jam Terisi',
            value: '${kin.quadrantCoverage}/4',
            sublabel: '${kin.strokeCount} goresan',
          ),
          ScreeningMetricTile(
            label: 'Jeda Terlama',
            value: '${(kin.maxHesitationMs / 1000).toStringAsFixed(1)} dtk',
            sublabel: 'Waktu menggores ${(kin.inkTimeRatio * 100).round()}%',
          ),
        ],
        interpretation:
            'Menggambar jam pukul 11:10 dengan ${kin.strokeCount} goresan dalam '
            '${(kin.completionMs / 1000).toStringAsFixed(1)} detik (nilai $rubricScore/5, '
            'bagian terisi ${kin.quadrantCoverage}/4). Catatan gerakan ini hanya perkiraan awal, bukan diagnosis.',
        shareableSummary:
            'BantuSehat · Menggambar jam: nilai $rubricScore/5, kebulatan ${(kin.contourCircularity * 100).round()}%, bagian terisi ${kin.quadrantCoverage}/4',
      ),
    );
  }

  ReliabilityGrade _mapRel(String code) => switch (code) {
    'high' => ReliabilityGrade.high,
    'low' => ReliabilityGrade.low,
    _ => ReliabilityGrade.medium,
  };

  ScreeningStage get _currentStage {
    if (_resultView != null) return ScreeningStage.result;
    if (_pvtPracticeMode || _tmtPractice || _stroopPractice || _sdmtPractice) {
      return ScreeningStage.practice;
    }
    if (_pvtActive ||
        _recallStep > 0 ||
        _tmtActive ||
        _stroopActive ||
        _digitActive ||
        _sdmtActive) {
      return ScreeningStage.active;
    }
    return ScreeningStage.prepare;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: HealtyAppBar(
        title: 'Tes Daya Ingat & Berpikir (8 Tes)',
        actions: const [ScreeningEvidenceButton(EvidenceTopic.cognitive)],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 28),
        children: [
          ScreeningStageStepper(current: _currentStage, includePractice: true),
          const SizedBox(height: 12),
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Latihan Daya Ingat & Berpikir (Bukan Diagnosis)',
                  style: AppTypography.titleMedium,
                ),
                const SizedBox(height: 6),
                Text(
                  'Berisi 8 tes mandiri berdasarkan metode penelitian, tetapi belum diuji sebagai satu paket tes klinis: kecepatan reaksi, ingat 5 kata, sambung titik A & B, '
                  'warna & kata (Stroop), ingat angka, cocokkan simbol, dan menggambar jam. '
                  'Bukan tes Mini-Cog, MMSE, atau MoCA dan bukan alat diagnosis.',
                  style: AppTypography.bodyMedium,
                ),
                const SizedBox(height: 10),
                Text(
                  'Info Tambahan (Opsional, membantu dokter membaca hasil):',
                  style: AppTypography.caption,
                ),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final age in const ['18-29', '30-44', '45-59', '60+'])
                      ChoiceChip(
                        label: Text('Usia $age'),
                        selected: _ageBracket == age,
                        onSelected: (_) => setState(() => _ageBracket = age),
                      ),
                  ],
                ),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final edu in const [
                      ('dasar', 'Pendidikan Dasar'),
                      ('menengah', 'Menengah'),
                      ('tinggi', 'Tinggi'),
                    ])
                      ChoiceChip(
                        label: Text(edu.$2),
                        selected: _educationLevel == edu.$1,
                        onSelected: (_) =>
                            setState(() => _educationLevel = edu.$1),
                      ),
                  ],
                ),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: _ageConfirmed,
                  onChanged: (v) => setState(() => _ageConfirmed = v ?? false),
                  title: const Text(
                    'Saya berusia 18 tahun ke atas dan paham ini bukan alat diagnosis',
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _taskChip(CognitiveTaskType.reaction, 'Kecepatan Reaksi'),
              _taskChip(CognitiveTaskType.recall, 'Ingat 5 Kata'),
              _taskChip(CognitiveTaskType.trail, 'Sambung Titik A'),
              _taskChip(CognitiveTaskType.tmtB, 'Sambung Titik B'),
              _taskChip(CognitiveTaskType.stroop, 'Warna & Kata'),
              _taskChip(CognitiveTaskType.digitSpan, 'Ingat Angka'),
              _taskChip(CognitiveTaskType.sdmt, 'Cocokkan Simbol'),
              _taskChip(CognitiveTaskType.clockDrawing, 'Menggambar Jam'),
            ],
          ),
          const SizedBox(height: 14),
          TestGuideCard(
            key: ValueKey(_selectedTask),
            id: switch (_selectedTask) {
              CognitiveTaskType.reaction => TestGuideId.reaction,
              CognitiveTaskType.recall => TestGuideId.recall,
              CognitiveTaskType.trail => TestGuideId.trail,
              CognitiveTaskType.tmtB => TestGuideId.tmtB,
              CognitiveTaskType.stroop => TestGuideId.stroop,
              CognitiveTaskType.digitSpan => TestGuideId.digitSpan,
              CognitiveTaskType.sdmt => TestGuideId.sdmt,
              CognitiveTaskType.clockDrawing => TestGuideId.clockDrawing,
            },
            compact: true,
            initiallyExpanded: true,
          ),
          const SizedBox(height: 14),
          if (_selectedTask == CognitiveTaskType.reaction) _buildPvtCard(),
          if (_selectedTask == CognitiveTaskType.recall) _buildRecallCard(),
          if (_selectedTask == CognitiveTaskType.trail)
            _buildTmtCard(isPartB: false),
          if (_selectedTask == CognitiveTaskType.tmtB)
            _buildTmtCard(isPartB: true),
          if (_selectedTask == CognitiveTaskType.stroop) _buildStroopCard(),
          if (_selectedTask == CognitiveTaskType.digitSpan)
            _buildDigitSpanCard(),
          if (_selectedTask == CognitiveTaskType.sdmt) _buildSdmtCard(),
          if (_selectedTask == CognitiveTaskType.clockDrawing)
            _buildClockCard(),
          if (_resultView != null) ...[
            const SizedBox(height: 16),
            ScreeningResultCard(
              title: _resultView!.title,
              status: _resultView!.status,
              reliability: _resultView!.reliability,
              reliabilityNote: _resultView!.reliabilityNote,
              metrics: _resultView!.metrics,
              chart: _resultView!.chart,
              interpretation: _resultView!.interpretation,
              purpose: testGuide(switch (_selectedTask) {
                CognitiveTaskType.reaction => TestGuideId.reaction,
                CognitiveTaskType.recall => TestGuideId.recall,
                CognitiveTaskType.trail => TestGuideId.trail,
                CognitiveTaskType.tmtB => TestGuideId.tmtB,
                CognitiveTaskType.stroop => TestGuideId.stroop,
                CognitiveTaskType.digitSpan => TestGuideId.digitSpan,
                CognitiveTaskType.sdmt => TestGuideId.sdmt,
                CognitiveTaskType.clockDrawing => TestGuideId.clockDrawing,
              }).purpose,
              whenToSeeDoctor: 'Periksakan ke dokter saraf atau dokter jiwa (psikiater) bila mudah lupa, sulit fokus, atau bingung waktu/tempat mulai mengganggu kegiatan sehari-hari.',
              shareableSummary: _resultView!.shareableSummary,
              saving: _saving,
              saveError: _saveError,
              onRetake: _resetForRetake,
              onRetrySave: _retrySaveLastResult,
              appState: widget.appState,
              chatHandoff: EarlyDetectionChatHandoff(
                instrumentTab: 'cognitive_screening',
                instrumentLabel: _resultView!.title,
                summary: _resultView!.shareableSummary,
                measurementId: _lastMeasurementId,
              ),
            ),
          ],
          const SizedBox(height: 18),
          _buildHistoryCard(),
        ],
      ),
    );
  }

  Widget _taskChip(CognitiveTaskType task, String label) {
    return ChoiceChip(
      label: Text(label),
      selected: _selectedTask == task,
      onSelected: (_) {
        _stopAllRunningTasks();
        setState(() {
          _selectedTask = task;
          _resultView = null;
        });
      },
    );
  }

  Widget _buildPvtCard() {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Tes Kecepatan Reaksi (PVT · 10 Kali)',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 6),
          Text(
            'Ketuk kotak secepatnya saat berubah HIJAU. Ada 2 latihan, lalu 10 percobaan dengan jeda acak 1,5–4,5 detik.',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 12),
          if (!_pvtActive)
            Row(
              children: [
                Expanded(
                  child: FilledButton(
                    onPressed: _ageConfirmed
                        ? () => _startPvt(withPractice: true)
                        : null,
                    child: const Text('Mulai Tes Reaksi (Latihan + 10 Kali)'),
                  ),
                ),
              ],
            )
          else ...[
            if (_pvtPracticeMode)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: ScreeningPracticeBanner(
                  message:
                      'Latihan ${_pvtPracticeDone + 1}/$_pvtPracticeTarget · Biasakan dulu sebelum dinilai.',
                  onSkip: () => setState(() {
                    _pvtPracticeMode = false;
                    _pvtReady = false;
                    _schedulePvtStimulus();
                  }),
                ),
              ),
            GestureDetector(
              onTap: _tapPvt,
              child: Container(
                height: 165,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: _pvtReady ? AppColors.triageGreen : AppColors.navy800,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Text(
                  _pvtReady
                      ? 'KETUK SEKARANG!'
                      : (_pvtTooEarly
                            ? 'Terlalu cepat! Tunggu warna hijau...'
                            : _pvtPracticeMode
                            ? 'Latihan ${_pvtPracticeDone + 1}/$_pvtPracticeTarget · Tunggu hijau...'
                            : 'Percobaan ${_pvtSamples.length + 1}/$_pvtScoredTarget · Tunggu hijau...'),
                  textAlign: TextAlign.center,
                  style: AppTypography.titleLarge.copyWith(color: Colors.white),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildRecallCard() {
    final currentSet = recallWordSets[_recallSetIdx];
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Tes Ingat 5 Kata (Acak)', style: AppTypography.titleMedium),
          const SizedBox(height: 8),
          if (_recallStep == 0)
            FilledButton(
              onPressed: _ageConfirmed ? _startRecall : null,
              child: const Text('Mulai Tes Ingat 5 Kata'),
            )
          else if (_recallStep == 1) ...[
            Text(
              'Hafalkan 5 kata berikut dengan saksama:',
              style: AppTypography.bodyMedium,
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final w in currentSet.targets)
                  Chip(
                    label: Text(w, style: AppTypography.titleMedium),
                    backgroundColor: AppColors.sky100,
                  ),
              ],
            ),
            const SizedBox(height: 14),
            FilledButton(
              onPressed: () => setState(() => _recallStep = 2),
              child: const Text('Sudah Hafal, Lanjut ke Soal Pengalih'),
            ),
          ] else if (_recallStep == 2) ...[
            Text(
              'Soal Pengalih (${_recallMathIdx + 1}/${currentSet.mathDistractors.length}): '
              '${currentSet.mathDistractors[_recallMathIdx].prompt}',
              style: AppTypography.titleMedium,
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              children: [
                for (final c
                    in currentSet.mathDistractors[_recallMathIdx].choices)
                  FilledButton.tonal(
                    onPressed: () => _answerRecallMath(c),
                    child: Text('$c'),
                  ),
              ],
            ),
          ] else ...[
            Text(
              'Langkah A · Ingat Sendiri (opsional): ketik kata yang Anda ingat',
              style: AppTypography.titleMedium,
            ),
            const SizedBox(height: 6),
            TextField(
              controller: _freeRecallCtrl,
              decoration: const InputDecoration(
                hintText: 'Contoh: meja, melati, sepeda...',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 14),
            Text(
              'Langkah B · Kenali Kembali: pilih 5 kata yang tadi ditampilkan',
              style: AppTypography.titleMedium,
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final w in _recognitionPool)
                  FilterChip(
                    label: Text(w),
                    selected: _pickedWords.contains(w),
                    onSelected: (sel) => setState(() {
                      if (sel) {
                        _pickedWords.add(w);
                      } else {
                        _pickedWords.remove(w);
                      }
                    }),
                  ),
              ],
            ),
            const SizedBox(height: 14),
            FilledButton(
              onPressed: _finishRecall,
              child: const Text('Simpan Jawaban Memori'),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildTmtCard({required bool isPartB}) {
    final activeHere = _tmtActive && _tmtIsPartB == isPartB;
    final title = isPartB
        ? 'Tes Sambung Titik B (1–A–2–B ... 8–H)'
        : 'Tes Sambung Titik A (1–15)';
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(title, style: AppTypography.titleMedium),
          const SizedBox(height: 6),
          Text(
            isPartB
                ? 'Ketuk 16 lingkaran secara bergantian angka dan huruf (1 → A → 2 → B ... → 8 → H).'
                : 'Ketuk 15 lingkaran bernomor 1 sampai 15 secara berurutan.',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 12),
          if (!activeHere)
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: _ageConfirmed
                        ? () => _startTmt(isPartB: isPartB, practice: true)
                        : null,
                    child: const Text('Latihan 4 Titik'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: FilledButton(
                    onPressed: _ageConfirmed
                        ? () => _startTmt(isPartB: isPartB, practice: false)
                        : null,
                    child: Text(
                      isPartB
                          ? 'Mulai Sambung Titik B (16 Titik)'
                          : 'Mulai Sambung Titik A (15 Titik)',
                    ),
                  ),
                ),
              ],
            )
          else ...[
            if (_tmtPractice)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: ScreeningPracticeBanner(
                  message: 'Latihan 4 titik · Setelah selesai, tes utama langsung dimulai.',
                  onSkip: () => _startTmt(isPartB: isPartB, practice: false),
                ),
              ),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Target berikutnya: ${_tmtTargetSeq[_tmtNextIdx]}',
                  style: AppTypography.titleMedium.copyWith(
                    color: AppColors.sky600,
                  ),
                ),
                Text(
                  'Kemajuan: $_tmtNextIdx/${_tmtTargetSeq.length} · Salah: $_tmtErrors',
                  style: AppTypography.caption,
                ),
              ],
            ),
            const SizedBox(height: 10),
            LayoutBuilder(
              builder: (ctx, constraints) {
                final w = constraints.maxWidth;
                const h = 340.0;
                return Container(
                  width: w,
                  height: h,
                  decoration: BoxDecoration(
                    color: AppColors.surfaceOff,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: AppColors.sky200),
                  ),
                  child: Stack(
                    children: [
                      Positioned.fill(
                        child: CustomPaint(
                          painter: _SpatialTrailPathPainter(
                            nodes: _tmtNodes,
                            completedCount: _tmtNextIdx,
                          ),
                        ),
                      ),
                      for (var i = 0; i < _tmtNodes.length; i++)
                        Positioned(
                          left: (_tmtNodes[i].nx * w - 21).clamp(4.0, w - 46.0),
                          top: (_tmtNodes[i].ny * h - 21).clamp(4.0, h - 46.0),
                          child: GestureDetector(
                            onTap: () => _tapTmtNode(_tmtNodes[i].label),
                            child: Container(
                              width: 42,
                              height: 42,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: i < _tmtNextIdx
                                    ? AppColors.triageGreen
                                    : Colors.white,
                                border: Border.all(
                                  color: i < _tmtNextIdx
                                      ? AppColors.triageGreen
                                      : AppColors.navy800,
                                  width: 2,
                                ),
                                boxShadow: const [
                                  BoxShadow(
                                    color: Color(0x18000000),
                                    blurRadius: 4,
                                    offset: Offset(0, 2),
                                  ),
                                ],
                              ),
                              child: Text(
                                _tmtNodes[i].label,
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 13,
                                  color: i < _tmtNextIdx
                                      ? Colors.white
                                      : AppColors.navy800,
                                ),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                );
              },
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildStroopCard() {
    final current = (_stroopActive && _stroopIdx < _stroopTrials.length)
        ? _stroopTrials[_stroopIdx]
        : null;
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Tes Warna & Kata · Stroop (Pilih WARNA TULISAN, Bukan Kata)',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 8),
          if (!_stroopActive)
            FilledButton(
              onPressed: _ageConfirmed
                  ? () => _startStroop(withPractice: true)
                  : null,
              child: const Text('Mulai Tes Warna & Kata (Latihan + 24 Kali)'),
            )
          else if (current != null) ...[
            if (_stroopPractice)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: ScreeningPracticeBanner(
                  message:
                      'Latihan ${_stroopIdx + 1}/${_stroopTrials.length} · Abaikan arti kata, pilih warna tulisannya.',
                  onSkip: () => _startStroop(withPractice: false),
                ),
              )
            else
              Text(
                'Percobaan ${_stroopIdx + 1}/${_stroopTrials.length}',
                style: AppTypography.caption,
                textAlign: TextAlign.center,
              ),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(vertical: 26),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AppColors.sky200),
              ),
              child: Center(
                child: Text(
                  current.displayWord,
                  style: TextStyle(
                    fontSize: 38,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 3,
                    color: _stroopColors[current.inkIndex].$2,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              alignment: WrapAlignment.center,
              children: [
                for (var i = 0; i < _stroopColors.length; i++)
                  FilledButton.tonal(
                    onPressed: () => _answerStroop(i),
                    child: Text(_stroopColors[i].$1),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildDigitSpanCard() {
    final currentDigit =
        (_digitShowing &&
            _digitRevealPos >= 0 &&
            _digitRevealPos < _digitEngine.currentSequence.length)
        ? _digitEngine.currentSequence[_digitRevealPos]
        : '';

    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Tes Ingat Angka (Maju & Mundur · 1 Angka/Detik)',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 6),
          Text(
            'Angka muncul satu per satu. Tiap jumlah angka dicoba 2 kali (berhenti bila keduanya salah). '
            'Masukkan jawaban lewat keypad layar di bawah.',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 12),
          if (!_digitActive)
            FilledButton(
              onPressed: _ageConfirmed ? _startDigitSpan : null,
              child: const Text('Mulai Tes Ingat Angka'),
            )
          else ...[
            Text(
              '${_digitEngine.backward ? "URUTAN MUNDUR (dibalik!)" : "URUTAN MAJU (sama seperti tadi)"} · '
              'Panjang ${_digitEngine.currentLength} · Percobaan ${_digitEngine.trialAtLength + 1}/2',
              style: AppTypography.caption.copyWith(
                fontWeight: FontWeight.w700,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            if (_digitShowing)
              Container(
                height: 108,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.navy800,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Text(
                  currentDigit,
                  style: const TextStyle(
                    fontSize: 48,
                    fontWeight: FontWeight.w900,
                    color: Colors.white,
                  ),
                ),
              )
            else ...[
              Container(
                padding: const EdgeInsets.symmetric(
                  vertical: 14,
                  horizontal: 16,
                ),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.surfaceOff,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.sky300),
                ),
                child: Text(
                  _digitInput.isEmpty ? 'Ketuk angka di bawah...' : _digitInput,
                  style: AppTypography.headlineMedium.copyWith(
                    letterSpacing: 6,
                    color: _digitInput.isEmpty
                        ? AppColors.textMuted
                        : AppColors.navy800,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              GridView.count(
                crossAxisCount: 3,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 8,
                crossAxisSpacing: 8,
                childAspectRatio: 2.2,
                children: [
                  for (final d in ['1', '2', '3', '4', '5', '6', '7', '8', '9'])
                    OutlinedButton(
                      onPressed: () => setState(() => _digitInput += d),
                      child: Text(d, style: AppTypography.titleLarge),
                    ),
                  OutlinedButton(
                    onPressed: _digitInput.isEmpty
                        ? null
                        : () => setState(
                            () => _digitInput = _digitInput.substring(
                              0,
                              _digitInput.length - 1,
                            ),
                          ),
                    child: const Icon(Icons.backspace_outlined, size: 18),
                  ),
                  OutlinedButton(
                    onPressed: () => setState(() => _digitInput += '0'),
                    child: Text('0', style: AppTypography.titleLarge),
                  ),
                  FilledButton(
                    onPressed: _digitInput.isNotEmpty ? _submitDigitSpan : null,
                    child: const Text('Kirim'),
                  ),
                ],
              ),
            ],
          ],
        ],
      ),
    );
  }

  Widget _buildSdmtCard() {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Tes Cocokkan Simbol (SDMT · 9 Simbol · 90 Detik)',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 8),
          // 9-symbol reference key grid
          GridView.count(
            crossAxisCount: 9,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 4,
            crossAxisSpacing: 4,
            childAspectRatio: 0.72,
            children: [
              for (var i = 0; i < sdmtSymbols9.length; i++)
                Container(
                  decoration: BoxDecoration(
                    color: AppColors.surfaceOff,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.sky200),
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        sdmtSymbols9[i],
                        style: const TextStyle(fontSize: 16),
                      ),
                      Text(
                        '${i + 1}',
                        style: AppTypography.caption.copyWith(
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 12),
          if (!_sdmtActive)
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: _ageConfirmed
                        ? () => _startSdmt(practice: true)
                        : null,
                    child: const Text('Latihan (6 Item)'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: FilledButton(
                    onPressed: _ageConfirmed
                        ? () => _startSdmt(practice: false)
                        : null,
                    child: const Text('Mulai Tes Simbol (90 Detik)'),
                  ),
                ),
              ],
            )
          else ...[
            if (_sdmtPractice)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: ScreeningPracticeBanner(
                  message:
                      'Latihan ${_sdmtPracticeDone + 1}/6 · Timer 90 detik mulai setelah latihan.',
                  onSkip: () => _startSdmt(practice: false),
                ),
              )
            else
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Sisa: $_sdmtRemainingSec dtk',
                    style: AppTypography.titleMedium.copyWith(
                      color: AppColors.rose600,
                    ),
                  ),
                  Text(
                    'Benar: $_sdmtCorrect / $_sdmtAttempts',
                    style: AppTypography.caption,
                  ),
                ],
              ),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(vertical: 16),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.sky300, width: 1.5),
              ),
              child: Text(
                sdmtSymbols9[_sdmtCurrentSymIdx],
                style: const TextStyle(fontSize: 48, color: AppColors.navy800),
              ),
            ),
            const SizedBox(height: 10),
            GridView.count(
              crossAxisCount: 3,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
              childAspectRatio: 2.3,
              children: [
                for (var n = 1; n <= 9; n++)
                  FilledButton.tonal(
                    onPressed: () => _answerSdmt(n),
                    child: Text('$n', style: AppTypography.titleLarge),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildClockCard() {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Tes Menggambar Jam (Pukul 11:10)',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 6),
          Text(
            'Gambar lingkaran jam, angka 1–12, dan dua jarum menunjuk pukul 11:10. '
            'Aplikasi mencatat gerakan goresan Anda dan nilai Shulman (5 kriteria).',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 12),
          Center(
            child: TraceGestureSurface(
              onStart: (position) {
                final now = DateTime.now().millisecondsSinceEpoch;
                setState(() {
                  _clockStrokes.add([
                    ClockStrokePoint(position.dx, position.dy, now),
                  ]);
                });
              },
              onMove: (position) {
                if (_clockStrokes.isEmpty) return;
                final now = DateTime.now().millisecondsSinceEpoch;
                setState(() {
                  _clockStrokes.last.add(
                    ClockStrokePoint(position.dx, position.dy, now),
                  );
                });
              },
              child: Container(
                width: 270,
                height: 270,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: AppColors.sky300, width: 1.5),
                ),
                child: CustomPaint(
                  painter: _ClockCanvasPainter(strokes: _clockStrokes),
                ),
              ),
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: _clockStrokes.isEmpty
                      ? null
                      : () => setState(() => _clockStrokes.removeLast()),
                  child: const Text('Batalkan Goresan'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton(
                  onPressed: _clockStrokes.isEmpty
                      ? null
                      : () => setState(() {
                          _clockStrokes.clear();
                          _clockRubricChecked.clear();
                        }),
                  child: const Text('Bersihkan'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            'Nilai Sendiri Gambar Jam Anda (Shulman, 5 Kriteria):',
            style: AppTypography.titleMedium,
          ),
          for (var i = 0; i < clockRubricCriteria.length; i++)
            CheckboxListTile(
              contentPadding: EdgeInsets.zero,
              dense: true,
              value: _clockRubricChecked.contains(i),
              onChanged: (v) => setState(() {
                if (v == true) {
                  _clockRubricChecked.add(i);
                } else {
                  _clockRubricChecked.remove(i);
                }
              }),
              title: Text(
                clockRubricCriteria[i],
                style: AppTypography.bodySmall,
              ),
            ),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: (_ageConfirmed && _clockStrokes.isNotEmpty)
                ? _saveClockDrawing
                : null,
            child: const Text('Simpan Gambar Jam'),
          ),
        ],
      ),
    );
  }

  String _formatHistorySummary(Map<String, dynamic> result) {
    final task = result['task']?.toString() ?? 'kognitif';
    switch (task) {
      case 'reaction':
        return 'Reaksi · Median ${result['median_ms'] ?? '-'} ms';
      case 'trail':
      case 'tmt_a':
        return 'TMT-A · ${((num.tryParse('${result['completion_ms']}') ?? 0) / 1000).toStringAsFixed(1)} dtk (${result['errors'] ?? 0} salah)';
      case 'tmt_b':
        return 'TMT-B · ${((num.tryParse('${result['completion_ms']}') ?? 0) / 1000).toStringAsFixed(1)} dtk (${result['errors'] ?? 0} salah)';
      case 'recall':
        return 'Ingat 5 Kata · ${result['words_recalled'] ?? '-'}/${result['words_total'] ?? 5}';
      case 'stroop':
        return 'Warna & Kata · Selisih ${result['interference_ms'] ?? '-'} ms (${result['accuracy_pct'] ?? '-'}%)';
      case 'digit_span':
        return 'Ingat Angka · Maju ${result['max_forward'] ?? '-'}, mundur ${result['max_backward'] ?? '-'}';
      case 'sdmt':
        return 'Cocokkan Simbol · ${result['correct_count'] ?? '-'} benar (${result['accuracy_pct'] ?? '-'}%)';
      case 'clock_drawing':
        return 'Menggambar Jam · Nilai ${result['rubric_score'] ?? '-'}/5';
      default:
        return 'Tugas: $task';
    }
  }

  Widget _buildHistoryCard() {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Riwayat Tes Daya Ingat', style: AppTypography.titleMedium),
          const SizedBox(height: 8),
          if (_history.isEmpty)
            Text(
              'Belum ada riwayat tes daya ingat.',
              style: AppTypography.caption,
            )
          else
            for (final item in _history.take(5))
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  _formatHistorySummary(item.result),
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
      ),
    );
  }
}

class _SpatialTrailPathPainter extends CustomPainter {
  final List<SpatialTrailNode> nodes;
  final int completedCount;

  const _SpatialTrailPathPainter({
    required this.nodes,
    required this.completedCount,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (completedCount < 2) return;
    final paint = Paint()
      ..color = AppColors.sky600.withValues(alpha: 0.7)
      ..strokeWidth = 3.0
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;

    for (var i = 1; i < completedCount && i < nodes.length; i++) {
      final a = Offset(
        nodes[i - 1].nx * size.width,
        nodes[i - 1].ny * size.height,
      );
      final b = Offset(nodes[i].nx * size.width, nodes[i].ny * size.height);
      canvas.drawLine(a, b, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _SpatialTrailPathPainter oldDelegate) =>
      oldDelegate.completedCount != completedCount ||
      oldDelegate.nodes != nodes;
}

class _ClockCanvasPainter extends CustomPainter {
  final List<List<ClockStrokePoint>> strokes;

  const _ClockCanvasPainter({required this.strokes});

  @override
  void paint(Canvas canvas, Size size) {
    final guidePaint = Paint()
      ..color = AppColors.sky100
      ..strokeWidth = 1;
    canvas.drawLine(
      Offset(size.width / 2, 12),
      Offset(size.width / 2, size.height - 12),
      guidePaint,
    );
    canvas.drawLine(
      Offset(12, size.height / 2),
      Offset(size.width - 12, size.height / 2),
      guidePaint,
    );

    final strokePaint = Paint()
      ..color = AppColors.navy800
      ..strokeWidth = 3.2
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke;

    for (final s in strokes) {
      if (s.length < 2) continue;
      final path = Path()..moveTo(s.first.x, s.first.y);
      for (var i = 1; i < s.length; i++) {
        path.lineTo(s[i].x, s[i].y);
      }
      canvas.drawPath(path, strokePaint);
    }
  }

  @override
  bool shouldRepaint(covariant _ClockCanvasPainter oldDelegate) => true;
}
