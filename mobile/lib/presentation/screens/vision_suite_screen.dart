// Extended Non-Diagnostic Vision Screening Suite (v2.0):
// 1. Exploratory forced-choice screen-contrast task (sRGB rendering)
// 2. Amsler Grid 20x20 (3 Distortion Types + Inverted Mode + Ghost Overlay)
// 3. Jaeger Near Vision (Shared 85.6mm Calibration + Unique Passages + 4-AFC Verification)
// 4. Duochrome Balance (3-Trial Randomized Side Swap + Consistency Check)
// 5. Visual Field Central Perimetry (20 Randomized Trials + Blank FP + Fixation Check + Heatmap)

import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/services/display_calibration_store.dart';
import '../../core/theme/app_colors.dart';
import '../widgets/measurement_history_card.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../early_detection/answer_thumbnail.dart';
import '../early_detection/stimulus_painters.dart';
import '../../domain/services/vision_suite_service.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/vision_suite/contrast_result_view.dart';
import '../widgets/vision_suite/amsler_result_view.dart';
import '../widgets/vision_suite/duochrome_result_view.dart';
import '../widgets/vision_suite/visual_field_result_view.dart';
import '../widgets/vision_suite/jaeger_result_view.dart';
import '../widgets/screening_flow_shell.dart';
import '../widgets/healty_app_bar.dart';
import '../widgets/early_detection/guided_eye_flow.dart';
import '../widgets/early_detection/test_guide_card.dart';
import '../../domain/services/early_detection/guided_steps.dart';
import '../../domain/services/early_detection/amsler_answer_sheet.dart';
import '../../domain/services/early_detection/contrast_answer_sheet.dart';
import '../../domain/services/early_detection/duochrome_answer_sheet.dart';
import '../../domain/services/early_detection/jaeger_answer_sheet.dart';
import '../../domain/services/early_detection/test_guides.dart';
import '../../domain/services/early_detection/visual_field_answer_sheet.dart';

enum VisionSubTest { contrast, amsler, jaeger, duochrome, visualField }

class VisionSuiteScreen extends StatefulWidget {
  final HealtyAppState appState;

  final VisionSubTest initialTest;

  const VisionSuiteScreen({
    super.key,
    required this.appState,
    this.initialTest = VisionSubTest.contrast,
  });

  @override
  State<VisionSuiteScreen> createState() => _VisionSuiteScreenState();
}

class _VisionSuiteScreenState extends State<VisionSuiteScreen> {
  late final VisionSubTest _activeTest = widget.initialTest;
  bool _saving = false;
  String? _saveStatus;
  String? _saveError;
  final Random _rng = Random();

  // ── Exploratory screen-contrast task ─────────────────────────────────────
  int _csEye = 0; // 0 right, 1 left
  int _csTripletIdx = 0;
  int _csLetterPos = 0; // 0, 1, 2 within triplet
  int _csTripletCorrect = 0;
  final List<int> _csRightTriplets = [];
  final List<int> _csLeftTriplets = [];
  final List<ContrastTrial> _csTrials = [];
  final List<JaegerTrial> _jaegerTrials = [];
  String _csTargetLetter = 'C';
  List<String> _csChoices = const ['C', 'D', 'H', 'K', 'N', 'R'];
  double _csRightLogCs = 0.0;
  double _csLeftLogCs = 0.0;
  bool _csDone = false;

  // ── Amsler Grid 20x20 ────────────────────────────────────────────────────
  GuidedPhase _amslerPhase = GuidedPhase.intro;
  int get _amslerEye => _amslerPhase == GuidedPhase.left ? 1 : 0;
  bool _amslerUsesLens = false;
  bool _amslerInverted = false;
  bool _amslerShowGhost = true;
  AmslerMarkType _amslerBrush = AmslerMarkType.wavy;
  final Map<String, AmslerMarkType> _amslerRightMarks = {};
  final Map<String, AmslerMarkType> _amslerLeftMarks = {};
  Set<String> _amslerGhostRight = const {};
  Set<String> _amslerGhostLeft = const {};

  // ── Jaeger Near Vision (Verified 4-AFC) ──────────────────────────────────
  double _calibrationFraction = 0.46;
  double? _savedPixelsPerMm;
  GuidedPhase _jaegerPhase = GuidedPhase.intro;
  int get _jaegerEye => _jaegerPhase == GuidedPhase.left ? 1 : 0;
  int _jaegerStepIdx = 0; // index into jaegerLevels (14..1)
  int? _jaegerRightBest;
  int? _jaegerLeftBest;
  bool get _jaegerDone => _jaegerPhase == GuidedPhase.done;

  // ── Duochrome Balance (3-Trial Randomized Side Swap) ─────────────────────
  final List<String> _duoRightTrials = [];
  final List<String> _duoLeftTrials = [];
  bool _duoSwapped = false;
  static const _duoTrialsPerEye = 3;
  GuidedPhase _duoPhase = GuidedPhase.intro;
  String? _csMeasurementId;
  String? _amslerMeasurementId;
  String? _jaegerMeasurementId;
  String? _duoMeasurementId;
  String? _vfMeasurementId;

  // ── Visual Field (20 Randomized Trials + Fixation Check) ─────────────────
  int _vfEye = 0;
  bool _vfRunning = false;
  bool _vfDone = false;
  List<VisualFieldScheduleItem> _vfSchedule = const [];
  int _vfTrialIndex = 0;
  VisualFieldScheduleItem? _vfCurrentItem;
  bool _vfFixationFlash = false;
  DateTime? _vfShownAt;
  bool _vfRespondedThisTrial = false;
  final List<({VisionQuadrant quadrant, bool seen, int? rtMs})> _vfTrials = [];
  final List<VisualFieldTrace> _vfEyeTraces = [];
  int _vfRightFp = 0;
  int _vfLeftFp = 0;
  int _vfRightFixLoss = 0;
  int _vfLeftFixLoss = 0;
  VisualFieldSummary? _vfRightSummary;
  VisualFieldSummary? _vfLeftSummary;
  Timer? _vfTimer;
  Timer? _vfHideTimer;

  @override
  void initState() {
    super.initState();
    _prepareContrastPrompt();
    _loadSharedState();
  }

  @override
  void dispose() {
    _vfTimer?.cancel();
    _vfHideTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadSharedState() async {
    final cal = await DisplayCalibrationStore.load();
    if (mounted && cal != null) {
      setState(() => _savedPixelsPerMm = cal.pixelsPerMm);
    }
    try {
      final amslerHistory = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'amsler_grid',
        limit: 1,
      );
      if (mounted && amslerHistory.isNotEmpty) {
        final r = amslerHistory.first.result;
        final prevR =
            (r['right_distorted_cells'] as List?)
                ?.map((e) => e.toString())
                .toSet() ??
            {};
        final prevL =
            (r['left_distorted_cells'] as List?)
                ?.map((e) => e.toString())
                .toSet() ??
            {};
        setState(() {
          _amslerGhostRight = prevR;
          _amslerGhostLeft = prevL;
        });
      }
    } catch (_) {}
  }

  Future<bool> Function()? _lastSave;

  void _retryLastSave() => _lastSave?.call();

  Future<bool> _saveMeasurement({
    required String instrumentId,
    required String sourceType,
    required Map<String, dynamic> result,
    required String journeyLabel,
    String? idOverride,
    String qualityStatus = 'indicative',
    Map<String, dynamic>? extraMeta,
  }) async {
    final id = idOverride ?? generateUuidV4();
    // Simpan ulang memakai payload & ID yang sama (tanpa duplikasi rekam).
    _lastSave = () => _saveMeasurement(
      instrumentId: instrumentId,
      sourceType: sourceType,
      result: result,
      journeyLabel: journeyLabel,
      idOverride: id,
      qualityStatus: qualityStatus,
      extraMeta: extraMeta,
    );
    setState(() {
      _saving = true;
      _saveStatus = null;
      _saveError = null;
    });
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: instrumentId,
          sourceType: sourceType,
          measuredAt: DateTime.now().toUtc(),
          protocolVersion: 'vision-suite-v2.0',
          algorithmVersion: 'vision-psychometric-2.0',
          qualityStatus: qualityStatus,
          result: result,
          metadata: {
            'platform': 'android',
            'protocol_note': 'Pemeriksaan penglihatan lanjutan v2 bersifat indikatif non-diagnostik.',
            ...?extraMeta,
          },
        ),
      );
      widget.appState.attachScanToJourney(
        tab: instrumentId,
        label: journeyLabel,
      );
      if (!mounted) return true;
      setState(() => _saveStatus = 'Hasil $journeyLabel tersimpan.');
      return true;
    } catch (e) {
      if (!mounted) return false;
      setState(() => _saveError = e.toString().replaceFirst('Exception: ', ''));
      return false;
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  // ── Contrast Sensitivity Logic ────────────────────────────────────────────
  void _prepareContrastPrompt() {
    _csTargetLetter =
        sloanContrastLetters[_rng.nextInt(sloanContrastLetters.length)];
    _csChoices = buildContrastLetterChoices(
      _csTargetLetter,
      _rng.nextInt(100000),
    );
  }

  void _answerContrastLetter(String? chosen) {
    HapticFeedback.selectionClick();
    final correct = chosen != null && chosen == _csTargetLetter;
    _csTrials.add(
      ContrastTrial(
        eye: _csEye,
        logCs: contrastLogCsLevels[_csTripletIdx],
        letter: _csTargetLetter,
        chosen: chosen,
      ),
    );
    setState(() {
      if (correct) _csTripletCorrect++;
      if (_csLetterPos < 2) {
        _csLetterPos++;
        _prepareContrastPrompt();
        return;
      }

      // Finished a 3-letter triplet
      if (_csEye == 0) {
        _csRightTriplets.add(_csTripletCorrect);
      } else {
        _csLeftTriplets.add(_csTripletCorrect);
      }
      final passedTriplet = _csTripletCorrect >= 2;
      _csLetterPos = 0;
      _csTripletCorrect = 0;

      if (passedTriplet && _csTripletIdx + 1 < contrastLogCsLevels.length) {
        _csTripletIdx++;
        _prepareContrastPrompt();
      } else {
        _finishContrastEye();
      }
    });
  }

  void _finishContrastEye() {
    if (_csEye == 0) {
      _csRightLogCs = computePelliRobsonLogCs(_csRightTriplets);
      _csEye = 1;
      _csTripletIdx = 0;
      _csLetterPos = 0;
      _csTripletCorrect = 0;
      _prepareContrastPrompt();
    } else {
      _csLeftLogCs = computePelliRobsonLogCs(_csLeftTriplets);
      _csDone = true;
      final id = _csMeasurementId ??= generateUuidV4();
      unawaited(_saveContrast(id));
    }
  }

  Future<void> _saveContrast(String id) async {
    final images = [
      for (final t in _csTrials)
        await paintToPngDataUri(
          (c, s) => paintLetterThumbnail(
            c,
            s,
            t.letter,
            contrastGrayChannel(t.logCs),
          ),
          size: 56,
        ),
    ];
    await _saveMeasurement(
      idOverride: id,
      instrumentId: 'contrast_sensitivity',
      sourceType: 'contrast_plate_response',
      result: {
        'right_log_cs': _csRightLogCs,
        'left_log_cs': _csLeftLogCs,
        'answer_sheet': buildContrastAnswerSheet(_csTrials, images),
      },
      journeyLabel: 'Tes Kontras Huruf',
      extraMeta: const {
        'gamma_corrected': true,
        'protocol_mode': 'pelli_robson_6afc',
      },
    );
  }

  List<({String quadrant, bool seen})> _fieldMapTrials(VisualFieldTrace t) => [
    for (final x in t.trials) (quadrant: x.quadrant, seen: x.seen),
  ];

  Future<void> _saveJaeger(String id, double pixelsPerMm) async {
    final images = [
      for (final t in _jaegerTrials)
        await paintToPngDataUri(
          (c, s) => paintJaegerText(
            c,
            s,
            jaegerPassages[t.level]?.sentence ?? '',
            t.level,
          ),
        ),
    ];
    await _saveMeasurement(
      idOverride: id,
      instrumentId: 'near_vision_jaeger',
      sourceType: 'jaeger_response',
      result: {
        'right_best_j': _jaegerRightBest ?? 15,
        'left_best_j': _jaegerLeftBest ?? 15,
        'pixels_per_mm': double.parse(pixelsPerMm.toStringAsFixed(2)),
        'answer_sheet': buildJaegerAnswerSheet(_jaegerTrials, images),
      },
      journeyLabel: 'Tes Baca Dekat',
    );
  }

  void _resetContrast() {
    setState(() {
      _csEye = 0;
      _csTripletIdx = 0;
      _csLetterPos = 0;
      _csTripletCorrect = 0;
      _csRightTriplets.clear();
      _csLeftTriplets.clear();
      _csTrials.clear();
      _csRightLogCs = 0.0;
      _csLeftLogCs = 0.0;
      _csMeasurementId = null;
      _csDone = false;
      _prepareContrastPrompt();
    });
  }

  // ── Jaeger Verified Logic ─────────────────────────────────────────────────
  void _answerJaegerOption(String? chosenOption) {
    HapticFeedback.selectionClick();
    final j = jaegerLevels[_jaegerStepIdx];
    final passage = jaegerPassages[j]!;
    final correct = chosenOption != null && chosenOption == passage.keyword;
    _jaegerTrials.add(
      JaegerTrial(
        eye: _jaegerEye,
        level: j,
        keyword: passage.keyword,
        chosen: chosenOption,
      ),
    );
    setState(() {
      if (correct) {
        if (_jaegerEye == 0) {
          _jaegerRightBest = j;
        } else {
          _jaegerLeftBest = j;
        }
        if (_jaegerStepIdx + 1 < jaegerLevels.length) {
          _jaegerStepIdx++;
          return;
        }
      }
      if (_jaegerEye == 0) _jaegerStepIdx = 0;
      _jaegerPhase = nextPhase(_jaegerPhase);
    });
  }

  void _resetJaeger() {
    setState(() {
      _jaegerPhase = GuidedPhase.intro;
      _jaegerStepIdx = 0;
      _jaegerRightBest = null;
      _jaegerLeftBest = null;
      _jaegerTrials.clear();
      _jaegerMeasurementId = null;
    });
  }

  // ── Visual Field 20-Trial Logic ───────────────────────────────────────────
  void _startVisualFieldEye(int eye) {
    _vfTimer?.cancel();
    _vfHideTimer?.cancel();
    setState(() {
      _vfEye = eye;
      _vfRunning = true;
      _vfDone = false;
      _vfSchedule = buildVisualFieldSchedule(
        DateTime.now().millisecondsSinceEpoch % 100000,
      );
      _vfTrialIndex = 0;
      _vfCurrentItem = null;
      _vfFixationFlash = false;
      _vfTrials.clear();
      if (eye == 0) {
        _vfEyeTraces.clear();
        _vfMeasurementId = null;
        _vfRightFp = 0;
        _vfRightFixLoss = 0;
        _vfRightSummary = null;
      } else {
        _vfLeftFp = 0;
        _vfLeftFixLoss = 0;
        _vfLeftSummary = null;
      }
    });
    _scheduleNextVfTrial();
  }

  Future<void> _scheduleNextVfTrial() async {
    if (!_vfRunning || !mounted) return;
    if (_vfTrialIndex >= _vfSchedule.length) {
      final fp = _vfEye == 0 ? _vfRightFp : _vfLeftFp;
      final fl = _vfEye == 0 ? _vfRightFixLoss : _vfLeftFixLoss;
      final summary = summarizeVisualField(
        trials: _vfTrials,
        falsePositives: fp,
        fixationLosses: fl,
      );
      _vfEyeTraces.add(
        VisualFieldTrace(
          trials: [
            for (final t in _vfTrials)
              (quadrant: t.quadrant.name, seen: t.seen, rtMs: t.rtMs),
          ],
          falsePositives: fp,
          fixationLosses: fl,
        ),
      );
      setState(() {
        _vfRunning = false;
        _vfCurrentItem = null;
        _vfFixationFlash = false;
        if (_vfEye == 0) {
          _vfRightSummary = summary;
          _vfEye = 1;
        } else {
          _vfLeftSummary = summary;
          _vfDone = true;
        }
      });
      if (_vfDone && _vfRightSummary != null && _vfLeftSummary != null) {
        final r = _vfRightSummary!;
        final l = _vfLeftSummary!;
        final rel = (r.reliabilityGrade == 'low' || l.reliabilityGrade == 'low')
            ? ReliabilityGrade.low
            : (r.reliabilityGrade == 'medium' || l.reliabilityGrade == 'medium')
            ? ReliabilityGrade.medium
            : ReliabilityGrade.high;
        final id = _vfMeasurementId ??= generateUuidV4();
        final rightMap = await paintToPngDataUri(
          (c, s) => paintFieldMap(c, s, _fieldMapTrials(_vfEyeTraces[0])),
          size: 160,
        );
        final leftMap = await paintToPngDataUri(
          (c, s) => paintFieldMap(c, s, _fieldMapTrials(_vfEyeTraces[1])),
          size: 160,
        );
        unawaited(
          _saveMeasurement(
            idOverride: id,
            instrumentId: 'visual_field_screening',
            sourceType: 'visual_field_response',
            qualityStatus: rel == ReliabilityGrade.low ? 'fair' : 'indicative',
            result: {
              'right_missed': r.missedCount,
              'left_missed': l.missedCount,
              'right_false_positives': r.falsePositives,
              'left_false_positives': l.falsePositives,
              'right_fixation_losses': r.fixationLosses,
              'left_fixation_losses': l.fixationLosses,
              'right_quadrants': r.seenRatioByQuadrant,
              'left_quadrants': l.seenRatioByQuadrant,
              'answer_sheet': buildVisualFieldAnswerSheet(
                _vfEyeTraces[0],
                _vfEyeTraces[1],
                rightImage: rightMap,
                leftImage: leftMap,
              ),
            },
            journeyLabel: 'Luas Pandangan',
            extraMeta: {'reliability_grade': reliabilityCode(rel)},
          ),
        );
      }
      return;
    }

    final item = _vfSchedule[_vfTrialIndex];
    _vfTimer = Timer(Duration(milliseconds: item.delayMs), () {
      if (!mounted || !_vfRunning) return;
      setState(() {
        _vfCurrentItem = item;
        _vfFixationFlash = item.kind == VisualFieldTrialKind.fixationCatch;
        _vfShownAt = DateTime.now();
        _vfRespondedThisTrial = false;
      });
      _vfHideTimer = Timer(const Duration(milliseconds: 1150), () {
        if (!mounted || !_vfRunning) return;
        if (!_vfRespondedThisTrial) {
          if (item.kind == VisualFieldTrialKind.stimulus &&
              item.quadrant != null) {
            _vfTrials.add((quadrant: item.quadrant!, seen: false, rtMs: null));
          } else if (item.kind == VisualFieldTrialKind.fixationCatch) {
            if (_vfEye == 0) {
              _vfRightFixLoss++;
            } else {
              _vfLeftFixLoss++;
            }
          }
        }
        setState(() {
          _vfCurrentItem = null;
          _vfFixationFlash = false;
          _vfTrialIndex++;
        });
        _scheduleNextVfTrial();
      });
    });
  }

  void _tapVisualFieldSeen({required bool fixationButton}) {
    if (!_vfRunning || _vfRespondedThisTrial) return;
    HapticFeedback.selectionClick();
    _vfRespondedThisTrial = true;
    final item = _vfCurrentItem;
    if (item == null || item.kind == VisualFieldTrialKind.blankCatch) {
      setState(() {
        if (_vfEye == 0) {
          _vfRightFp++;
        } else {
          _vfLeftFp++;
        }
      });
      return;
    }
    if (item.kind == VisualFieldTrialKind.fixationCatch) {
      if (!fixationButton) {
        setState(() {
          if (_vfEye == 0) {
            _vfRightFixLoss++;
          } else {
            _vfLeftFixLoss++;
          }
        });
      }
      setState(() => _vfFixationFlash = false);
      return;
    }
    if (item.quadrant != null) {
      final rt = _vfShownAt == null
          ? 380
          : DateTime.now().difference(_vfShownAt!).inMilliseconds;
      _vfTrials.add((quadrant: item.quadrant!, seen: true, rtMs: rt));
      setState(() => _vfCurrentItem = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: HealtyAppBar(
        title: 'Lima Tes Penglihatan Lainnya',
        actions: const [ScreeningEvidenceButton(EvidenceTopic.advancedVision)],
      ),
      body: Container(
        color: AppColors.canvasBg,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
          children: [
            FrostedGlassCard(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'SUITE PENGLIHATAN KLINIS V2 · NON-DIAGNOSTIK',
                    style: AppTypography.eyebrow,
                  ),
                  const SizedBox(height: 6),
                  Text(switch (_activeTest) {
                    VisionSubTest.contrast => 'Kontras Huruf',
                    VisionSubTest.amsler => 'Garis Kisi (Amsler)',
                    VisionSubTest.jaeger => 'Baca Dekat (Jaeger)',
                    VisionSubTest.duochrome => 'Merah–Hijau (Duokrom)',
                    VisionSubTest.visualField => 'Luas Pandangan',
                  }, style: AppTypography.titleLarge),
                ],
              ),
            ),
            if (_saveStatus != null) ...[
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFECFDF5),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: AppColors.triageGreen.withValues(alpha: 0.35),
                  ),
                ),
                child: Text(
                  _saveStatus!,
                  style: AppTypography.bodySmall.copyWith(
                    color: AppColors.triageGreen,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
            if (_saveError != null) ...[
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFF1F2),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: AppColors.triageRed.withValues(alpha: 0.35),
                  ),
                ),
                child: Text(
                  'Gagal menyimpan: $_saveError',
                  style: AppTypography.bodySmall.copyWith(
                    color: AppColors.triageRed,
                  ),
                ),
              ),
            ],
            const SizedBox(height: 14),
            if (!_isGuided) ...[
              TestGuideCard(
                key: ValueKey(_activeTest),
                id: switch (_activeTest) {
                  VisionSubTest.contrast => TestGuideId.contrast,
                  VisionSubTest.amsler => TestGuideId.amsler,
                  VisionSubTest.jaeger => TestGuideId.jaeger,
                  VisionSubTest.duochrome => TestGuideId.duochrome,
                  VisionSubTest.visualField => TestGuideId.visualField,
                },
                compact: true,
                initiallyExpanded: true,
              ),
              const SizedBox(height: 14),
            ],
            switch (_activeTest) {
              VisionSubTest.contrast => _buildContrastCard(),
              VisionSubTest.amsler => _buildAmslerCard(),
              VisionSubTest.jaeger => _buildJaegerCard(),
              VisionSubTest.duochrome => _buildDuochromeCard(),
              VisionSubTest.visualField => _buildVisualFieldCard(),
            },
            const SizedBox(height: 14),
            MeasurementHistoryCard(
              appState: widget.appState,
              instrumentId: switch (_activeTest) {
                VisionSubTest.contrast => 'contrast_sensitivity',
                VisionSubTest.amsler => 'amsler_grid',
                VisionSubTest.jaeger => 'near_vision_jaeger',
                VisionSubTest.duochrome => 'duochrome_balance',
                VisionSubTest.visualField => 'visual_field_screening',
              },
              title: 'Riwayat tes ini',
              refreshKey: _saveStatus,
            ),
          ],
        ),
      ),
    );
  }

  bool get _isGuided =>
      _activeTest == VisionSubTest.amsler ||
      _activeTest == VisionSubTest.jaeger ||
      _activeTest == VisionSubTest.duochrome;

  Widget _buildContrastCard() {
    final logCs = contrastLogCsLevels[_csTripletIdx];
    final gray = contrastGrayChannel(logCs);

    if (_csDone) {
      return ContrastResultView(
        csLeftLogCs: _csLeftLogCs,
        csLeftTriplets: _csLeftTriplets,
        csMeasurementId: _csMeasurementId,
        csRightLogCs: _csRightLogCs,
        csRightTriplets: _csRightTriplets,
        saveError: _saveError,
        saving: _saving,
        onRetrySave: _retryLastSave,
        onRetake: _resetContrast,
        appState: widget.appState,
      );
    }

    return FrostedGlassCard(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Tes Kontras Huruf (Tes Awal)', style: AppTypography.titleLarge),
          const SizedBox(height: 4),
          Text(
            'Mata ${_csEye == 0 ? "Kanan" : "Kiri"} · Tingkat kontras ${logCs.toStringAsFixed(2)} · Huruf ${_csLetterPos + 1}/3',
            style: AppTypography.bodySmall.copyWith(
              color: AppColors.navy800,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'Pilih huruf yang terlihat pada kotak putih (bukan tebakan — pilih "Tidak Terlihat" bila samar total).',
            style: AppTypography.caption,
          ),
          const SizedBox(height: 12),
          Container(
            height: 230,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.sky200, width: 1.5),
            ),
            alignment: Alignment.center,
            child: Text(
              _csTargetLetter,
              style: TextStyle(
                fontSize: 130,
                fontWeight: FontWeight.w800,
                color: Color.fromARGB(255, gray, gray, gray),
              ),
            ),
          ),
          const SizedBox(height: 14),
          GridView.count(
            crossAxisCount: 3,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            childAspectRatio: 2.1,
            children: [
              for (final ch in _csChoices)
                OutlinedButton(
                  onPressed: () => _answerContrastLetter(ch),
                  style: OutlinedButton.styleFrom(
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: Text(
                    ch,
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: () {
              // Immediately fail current eye triplet if letter is invisible
              setState(() {
                if (_csEye == 0) {
                  _csRightTriplets.add(_csTripletCorrect);
                } else {
                  _csLeftTriplets.add(_csTripletCorrect);
                }
                _finishContrastEye();
              });
            },
            child: const Text('Tidak Terlihat (Akhiri Mata Ini)'),
          ),
        ],
      ),
    );
  }

  Widget _buildAmslerCard() => GuidedEyeFlow(
    test: GuidedTestId.amsler,
    guideId: TestGuideId.amsler,
    phase: _amslerPhase,
    onAdvance: () => setState(() => _amslerPhase = nextPhase(_amslerPhase)),
    active: _buildAmslerActive(),
    result: AmslerResultView(
      amslerLeftMarks: _amslerLeftMarks,
      amslerMeasurementId: _amslerMeasurementId,
      amslerRightMarks: _amslerRightMarks,
      amslerUsesLens: _amslerUsesLens,
      saveError: _saveError,
      saving: _saving,
      onRetrySave: _retryLastSave,
      onRetake: () => setState(() {
        _amslerRightMarks.clear();
        _amslerLeftMarks.clear();
        _amslerMeasurementId = null;
        _amslerPhase = GuidedPhase.intro;
      }),
      appState: widget.appState,
    ),
  );

  Widget _buildAmslerActive() {
    final activeMap = _amslerEye == 0 ? _amslerRightMarks : _amslerLeftMarks;
    final ghostSet = _amslerEye == 0 ? _amslerGhostRight : _amslerGhostLeft;
    final rightSum = summarizeAmslerGrid(_amslerRightMarks);
    final leftSum = summarizeAmslerGrid(_amslerLeftMarks);

    Color brushColor(AmslerMarkType t) => switch (t) {
      AmslerMarkType.wavy => Colors.orange.withValues(alpha: 0.65),
      AmslerMarkType.scotoma => Colors.red.withValues(alpha: 0.7),
      AmslerMarkType.blur => Colors.blueGrey.withValues(alpha: 0.55),
    };

    return FrostedGlassCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Mata ${_amslerEye == 0 ? "kanan" : "kiri"} · tutup mata ${_amslerEye == 0 ? "kiri" : "kanan"}',
            style: AppTypography.caption.copyWith(
              color: AppColors.sky600,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            'Adakah garis yang bengkok, putus, atau kabur?',
            style: AppTypography.titleLarge,
          ),
          const SizedBox(height: 4),
          Text(
            'Tatap titik merah di tengah kisi dari jarak sekitar 30 cm dan jangan melirik. Bila ada area yang tampak salah, pilih jenisnya di bawah lalu ketuk kotak di area itu. Bila semuanya lurus, langsung tekan tombol selesai.',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              const Spacer(),
              IconButton(
                tooltip: 'Mode Latar Gelap',
                icon: Icon(
                  _amslerInverted
                      ? Icons.light_mode_rounded
                      : Icons.dark_mode_rounded,
                ),
                onPressed: () =>
                    setState(() => _amslerInverted = !_amslerInverted),
              ),
            ],
          ),
          Wrap(
            spacing: 6,
            children: [
              ChoiceChip(
                label: const Text('Bergelombang (garis melengkung)'),
                selected: _amslerBrush == AmslerMarkType.wavy,
                onSelected: (_) =>
                    setState(() => _amslerBrush = AmslerMarkType.wavy),
              ),
              ChoiceChip(
                label: const Text('Ada bagian hilang (kotak kosong)'),
                selected: _amslerBrush == AmslerMarkType.scotoma,
                onSelected: (_) =>
                    setState(() => _amslerBrush = AmslerMarkType.scotoma),
              ),
              ChoiceChip(
                label: const Text('Buram (garis kabur)'),
                selected: _amslerBrush == AmslerMarkType.blur,
                onSelected: (_) =>
                    setState(() => _amslerBrush = AmslerMarkType.blur),
              ),
            ],
          ),
          SwitchListTile.adaptive(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: const Text('Memakai kacamata baca/koreksi'),
            value: _amslerUsesLens,
            onChanged: (v) => setState(() => _amslerUsesLens = v),
          ),
          if (ghostSet.isNotEmpty)
            SwitchListTile.adaptive(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: Text(
                'Tampilkan Ghost Overlay riwayat (${ghostSet.length} sel)',
              ),
              value: _amslerShowGhost,
              onChanged: (v) => setState(() => _amslerShowGhost = v),
            ),
          const SizedBox(height: 8),
          Center(
            child: SizedBox(
              width: 320,
              height: 320,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  GridView.builder(
                    physics: const NeverScrollableScrollPhysics(),
                    gridDelegate:
                        const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: amslerGridDimension,
                        ),
                    itemCount: amslerGridDimension * amslerGridDimension,
                    itemBuilder: (_, idx) {
                      final r = idx ~/ amslerGridDimension;
                      final c = idx % amslerGridDimension;
                      final key = 'R${r}C$c';
                      final mark = activeMap[key];
                      final isGhost =
                          _amslerShowGhost && ghostSet.contains(key);
                      final bg = mark != null
                          ? brushColor(mark)
                          : (isGhost
                                ? Colors.purple.withValues(alpha: 0.22)
                                : (_amslerInverted
                                      ? Colors.black
                                      : Colors.white));
                      return GestureDetector(
                        onTap: () {
                          HapticFeedback.selectionClick();
                          setState(() {
                            if (activeMap.containsKey(key)) {
                              activeMap.remove(key);
                            } else {
                              activeMap[key] = _amslerBrush;
                            }
                          });
                        },
                        child: Container(
                          decoration: BoxDecoration(
                            color: bg,
                            border: Border.all(
                              color: _amslerInverted
                                  ? Colors.white54
                                  : Colors.black45,
                              width: 0.45,
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                  // True geometric center fixation dot
                  IgnorePointer(
                    child: Container(
                      width: 10,
                      height: 10,
                      decoration: BoxDecoration(
                        color: AppColors.rose600,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 1.5),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 10),
          Text(
            'Kanan: ${rightSum.isNormal ? "Normal" : "${rightSum.markedCount} sel (${rightSum.affectedPct}%)"} · '
            'Kiri: ${leftSum.isNormal ? "Normal" : "${leftSum.markedCount} sel (${leftSum.affectedPct}%)"}',
            style: AppTypography.bodySmall.copyWith(
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: () => setState(() => activeMap.clear()),
                  child: const Text('Bersihkan'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: FilledButton(
                  onPressed: _saving
                      ? null
                      : () async {
                          if (_amslerEye == 0) {
                            setState(
                              () => _amslerPhase = nextPhase(_amslerPhase),
                            );
                            return;
                          }
                          final id = _amslerMeasurementId ??= generateUuidV4();
                          setState(() => _amslerPhase = GuidedPhase.done);
                          final rightMarks = {
                            for (final e in _amslerRightMarks.entries)
                              e.key: e.value.name,
                          };
                          final leftMarks = {
                            for (final e in _amslerLeftMarks.entries)
                              e.key: e.value.name,
                          };
                          final rightImage = await paintToPngDataUri(
                            (c, s) => paintAmslerGrid(c, s, rightMarks),
                            size: 160,
                          );
                          final leftImage = await paintToPngDataUri(
                            (c, s) => paintAmslerGrid(c, s, leftMarks),
                            size: 160,
                          );
                          unawaited(
                            _saveMeasurement(
                              idOverride: id,
                              instrumentId: 'amsler_grid',
                              sourceType: 'amsler_grid_response',
                              result: {
                                'right_normal': rightSum.isNormal,
                                'left_normal': leftSum.isNormal,
                                'right_distorted_cells': _amslerRightMarks.keys
                                    .toList(),
                                'left_distorted_cells': _amslerLeftMarks.keys
                                    .toList(),
                                'right_marks_by_type': rightSum.marksByType,
                                'left_marks_by_type': leftSum.marksByType,
                                'right_affected_pct': rightSum.affectedPct,
                                'left_affected_pct': leftSum.affectedPct,
                                'uses_corrective_lens': _amslerUsesLens,
                                'answer_sheet': buildAmslerAnswerSheet(
                                  rightMarks,
                                  leftMarks,
                                  _amslerUsesLens,
                                  rightImage: rightImage,
                                  leftImage: leftImage,
                                ),
                              },
                              journeyLabel: 'Tes Garis Kisi (Amsler)',
                              extraMeta: const {
                                'viewing_distance_cm': 30,
                                'protocol_mode': 'amsler_20x20',
                              },
                            ),
                          );
                        },
                  child: Text(
                    _amslerEye == 0
                        ? 'Selesai, lanjut ke mata kiri'
                        : 'Selesai dan lihat hasil',
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildJaegerCard() {
    return LayoutBuilder(
      builder: (context, constraints) {
        final maxCardSpace = (constraints.maxWidth - 32).clamp(160.0, 420.0);
        final cardBoxWidth = maxCardSpace * _calibrationFraction;
        final pixelsPerMm =
            _savedPixelsPerMm ??
            (cardBoxWidth / DisplayCalibrationStore.referenceCardWidthMm);
        final jLevel = jaegerLevels[_jaegerStepIdx];
        final passage = jaegerPassages[jLevel]!;
        final fontDp = jaegerFontSizeDp(jLevel, pixelsPerMm);

        void saveJaegerIfDone() {
          if (!_jaegerDone) return;
          final id = _jaegerMeasurementId ??= generateUuidV4();
          unawaited(_saveJaeger(id, pixelsPerMm));
        }

        final calibration = <Widget>[
          if (_savedPixelsPerMm == null) ...[
            const SizedBox(height: 12),
            Text(
              'Atur ukuran layar (sekali saja)',
              style: AppTypography.titleMedium,
            ),

            Text(
              'Tempelkan kartu ATM/KTP (85,6 mm) ke layar, lalu geser slider sampai lebar kotak sama dengan kartu:',
              style: AppTypography.caption,
            ),
            const SizedBox(height: 6),
            Center(
              child: Container(
                width: cardBoxWidth,
                height: cardBoxWidth * (53.98 / 85.6),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.sky100,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: AppColors.sky600, width: 1.5),
                ),
                child: Text(
                  'Kartu 85,6 × 54,0 mm',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
            Slider(
              value: _calibrationFraction,
              min: 0.25,
              max: 0.9,
              onChanged: (v) => setState(() => _calibrationFraction = v),
            ),
          ],
        ];

        final question = FrostedGlassCard(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Mata ${_jaegerEye == 0 ? "kanan" : "kiri"} · soal ${_jaegerStepIdx + 1} dari ${jaegerLevels.length}',
                style: AppTypography.caption.copyWith(
                  color: AppColors.sky600,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                'Baca kalimat ini, lalu pilih kata yang ada di dalamnya',
                style: AppTypography.titleLarge,
              ),
              const SizedBox(height: 4),
              Text(
                'Tutup mata ${_jaegerEye == 0 ? "kiri" : "kanan"}. Huruf J$jLevel (${passage.mEquivalent}); tiap soal hurufnya lebih kecil. Bila sudah tidak terbaca, tekan "Tidak terbaca".',
                style: AppTypography.bodySmall,
              ),
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.sky200),
                ),
                child: Text(
                  passage.sentence,
                  style: TextStyle(
                    fontSize: fontDp,
                    color: AppColors.navy950,
                    height: 1.4,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Text(
                'Kata mana yang ada di kalimat di atas?',
                style: AppTypography.caption.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final opt in buildJaegerChoices(
                    passage,
                    _jaegerEye * 97 + jLevel * 31,
                  ))
                    OutlinedButton(
                      onPressed: () {
                        _answerJaegerOption(opt);
                        saveJaegerIfDone();
                      },
                      child: Text(opt),
                    ),
                ],
              ),
              const SizedBox(height: 8),
              TextButton(
                onPressed: () {
                  _answerJaegerOption(null);
                  saveJaegerIfDone();
                },
                child: const Text('Tidak terbaca'),
              ),
            ],
          ),
        );

        return GuidedEyeFlow(
          test: GuidedTestId.jaeger,
          guideId: TestGuideId.jaeger,
          phase: _jaegerPhase,
          onAdvance: () =>
              setState(() => _jaegerPhase = nextPhase(_jaegerPhase)),
          introExtra: calibration,
          active: question,
          result: JaegerResultView(
            jaegerLeftBest: _jaegerLeftBest,
            jaegerMeasurementId: _jaegerMeasurementId,
            jaegerRightBest: _jaegerRightBest,
            saveError: _saveError,
            savedPixelsPerMm: _savedPixelsPerMm,
            saving: _saving,
            onRetrySave: _retryLastSave,
            onRetake: _resetJaeger,
            appState: widget.appState,
          ),
        );
      },
    );
  }

  Widget _buildDuochromeCard() => GuidedEyeFlow(
    test: GuidedTestId.duochrome,
    guideId: TestGuideId.duochrome,
    phase: _duoPhase,
    onAdvance: () => setState(() => _duoPhase = nextPhase(_duoPhase)),
    active: _buildDuochromeActive(),
    result: DuochromeResultView(
      duoLeftTrials: _duoLeftTrials,
      duoMeasurementId: _duoMeasurementId,
      duoRightTrials: _duoRightTrials,
      saveError: _saveError,
      saving: _saving,
      onRetrySave: _retryLastSave,
      onRetake: () => setState(() {
        _duoRightTrials.clear();
        _duoLeftTrials.clear();
        _duoMeasurementId = null;
        _duoSwapped = false;
        _duoPhase = GuidedPhase.intro;
      }),
      appState: widget.appState,
    ),
  );

  /// Jawaban satu soal untuk mata yang sedang dites; setelah soal ke-3 sistem
  /// lanjut ke mata kiri, atau menyimpan dan menampilkan hasil.
  void _answerDuochrome(String value) {
    final rightEye = _duoPhase == GuidedPhase.right;
    final trials = rightEye ? _duoRightTrials : _duoLeftTrials;
    setState(() {
      trials.add(value);
      _duoSwapped = !_duoSwapped;
      if (trials.length < _duoTrialsPerEye) return;
      _duoPhase = nextPhase(_duoPhase);
    });
    if (!rightEye && trials.length >= _duoTrialsPerEye) {
      unawaited(_saveDuochrome());
    }
  }

  Future<void> _saveDuochrome() async {
    final rightSum = summarizeDuochromeTrials(
      _duoRightTrials.isEmpty ? const ['equal'] : _duoRightTrials,
    );
    final leftSum = summarizeDuochromeTrials(
      _duoLeftTrials.isEmpty ? const ['equal'] : _duoLeftTrials,
    );
    final rPref = _duoRightTrials.length == 1
        ? _duoRightTrials.first
        : rightSum.preference;
    final lPref = _duoLeftTrials.length == 1
        ? _duoLeftTrials.first
        : leftSum.preference;
    final id = _duoMeasurementId ??= generateUuidV4();
    final duoImage = await paintToPngDataUri(
      (c, s) => paintDuochromeDisplay(c, s),
      size: 160,
    );
    await _saveMeasurement(
      idOverride: id,
      instrumentId: 'duochrome_balance',
      sourceType: 'duochrome_response',
      result: {
        'right_preference': rPref,
        'left_preference': lPref,
        'right_consistent': rightSum.consistent,
        'left_consistent': leftSum.consistent,
        'trials_per_eye': max(_duoRightTrials.length, _duoLeftTrials.length),
        'answer_sheet': buildDuochromeAnswerSheet(
          _duoRightTrials,
          _duoLeftTrials,
          image: duoImage,
        ),
      },
      journeyLabel: 'Merah–Hijau (Duokrom)',
      extraMeta: {
        'reliability_grade': (rightSum.consistent && leftSum.consistent)
            ? 'high'
            : 'medium',
      },
    );
  }

  Widget _duochromePanel(Color color) => Expanded(
    child: Container(
      height: 180,
      color: color,
      alignment: Alignment.center,
      child: const Text(
        '◎  E',
        style: TextStyle(
          fontSize: 34,
          fontWeight: FontWeight.w800,
          color: Colors.black,
        ),
      ),
    ),
  );

  Widget _buildDuochromeActive() {
    final rightEye = _duoPhase == GuidedPhase.right;
    final answered = (rightEye ? _duoRightTrials : _duoLeftTrials).length;
    final red = _duochromePanel(const Color(0xFFD32F2F));
    final green = _duochromePanel(const Color(0xFF2E7D32));
    return FrostedGlassCard(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Mata ${rightEye ? "kanan" : "kiri"} · soal ${answered + 1} dari $_duoTrialsPerEye',
            style: AppTypography.caption.copyWith(
              color: AppColors.sky600,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            'Huruf di sisi mana yang tampak lebih hitam dan tajam?',
            style: AppTypography.titleLarge,
          ),
          const SizedBox(height: 4),
          Text(
            'Tutup mata ${rightEye ? "kiri" : "kanan"}. Posisi merah dan hijau ditukar otomatis setiap soal.',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: Row(children: _duoSwapped ? [green, red] : [red, green]),
          ),
          const SizedBox(height: 12),
          for (final (value, label) in const [
            ('red', 'Merah lebih jelas'),
            ('equal', 'Sama jelas'),
            ('green', 'Hijau lebih jelas'),
          ])
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: OutlinedButton(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(50),
                ),
                onPressed: () => _answerDuochrome(value),
                child: Text(label),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildVisualFieldCard() {
    if (_vfDone && _vfRightSummary != null && _vfLeftSummary != null) {
      return VisualFieldResultView(
        saveError: _saveError,
        saving: _saving,
        vfLeftSummary: _vfLeftSummary,
        vfMeasurementId: _vfMeasurementId,
        vfRightSummary: _vfRightSummary,
        onRetrySave: _retryLastSave,
        onRetake: () => _startVisualFieldEye(0),
        appState: widget.appState,
      );
    }

    final item = _vfCurrentItem;
    final showDot =
        item != null &&
        item.kind == VisualFieldTrialKind.stimulus &&
        item.quadrant != null;
    final inset = (item?.outerRing ?? true) ? 18.0 : 54.0;
    final dotColor = (item?.dimStimulus ?? false)
        ? Colors.amberAccent.withValues(alpha: 0.55)
        : Colors.amberAccent;

    return FrostedGlassCard(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Tes Luas Pandangan Tengah (20 Kali · 4 Sudut)',
            style: AppTypography.titleLarge,
          ),
          const SizedBox(height: 6),
          Text(
            'Fokus terus pada tanda + di tengah. Tekan "Kilat Terlihat!" saat titik muncul di sudut, '
            'atau tekan "Tanda + Biru" bila tanda + tengah menyala biru (untuk cek pandangan tetap ke tengah).',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 12),
          Container(
            height: 236,
            decoration: BoxDecoration(
              color: const Color(0xFF0F172A),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Stack(
              children: [
                Center(
                  child: Icon(
                    Icons.add,
                    color: _vfFixationFlash ? Colors.cyanAccent : Colors.white,
                    size: _vfFixationFlash ? 34 : 26,
                  ),
                ),
                if (showDot && item.quadrant == VisionQuadrant.upperLeft)
                  Positioned(
                    top: inset,
                    left: inset,
                    child: _StimulusDot(color: dotColor),
                  ),
                if (showDot && item.quadrant == VisionQuadrant.upperRight)
                  Positioned(
                    top: inset,
                    right: inset,
                    child: _StimulusDot(color: dotColor),
                  ),
                if (showDot && item.quadrant == VisionQuadrant.lowerLeft)
                  Positioned(
                    bottom: inset,
                    left: inset,
                    child: _StimulusDot(color: dotColor),
                  ),
                if (showDot && item.quadrant == VisionQuadrant.lowerRight)
                  Positioned(
                    bottom: inset,
                    right: inset,
                    child: _StimulusDot(color: dotColor),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          if (!_vfRunning) ...[
            FilledButton.icon(
              onPressed: () => _startVisualFieldEye(_vfEye),
              icon: const Icon(Icons.play_arrow_rounded),
              label: Text(
                _vfEye == 0
                    ? 'Mulai Mata Kanan (20 Kali)'
                    : 'Lanjut Mata Kiri (Kanan terlewat ${_vfRightSummary?.missedCount ?? 0})',
              ),
            ),
          ] else ...[
            Row(
              children: [
                Expanded(
                  flex: 2,
                  child: SizedBox(
                    height: 52,
                    child: FilledButton(
                      onPressed: () =>
                          _tapVisualFieldSeen(fixationButton: false),
                      child: Text('Kilat Terlihat! (${_vfTrialIndex + 1}/20)'),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: SizedBox(
                    height: 52,
                    child: OutlinedButton(
                      onPressed: () =>
                          _tapVisualFieldSeen(fixationButton: true),
                      child: const Text('Tanda + Biru'),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _StimulusDot extends StatelessWidget {
  final Color color;

  const _StimulusDot({required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 16,
      height: 16,
      decoration: BoxDecoration(
        color: color,
        shape: BoxShape.circle,
        boxShadow: [
          BoxShadow(color: color.withValues(alpha: 0.6), blurRadius: 8),
        ],
      ),
    );
  }
}
