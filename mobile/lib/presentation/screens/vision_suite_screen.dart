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
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/vision_suite_service.dart';
import '../state/healty_app_state.dart';
import '../widgets/screening_charts.dart';
import '../widgets/screening_flow_shell.dart';

enum VisionSubTest { contrast, amsler, jaeger, duochrome, visualField }

const _visionSuiteMethodology = MethodologyReference(
  title: 'Pemeriksaan Mandiri Penglihatan Tambahan (5 Modul)',
  protocolSummary: 'Tugas interaktif buatan BantuSehat untuk kontras, distorsi pusat (grid Amsler), baca dekat, duokrom, dan deteksi stimulus sederhana.',
  metricNotes: 'Skor menunjukkan jawaban pada tugas ini saja. Tidak ada ambang diagnosis tervalidasi untuk versi digital BantuSehat.',
  validationStatus: 'Protokol dan tampilan digital suite ini belum divalidasi terhadap pemeriksaan klinis. Skor, kontrol fiksasi, dan koreksi gamma tidak sama dengan akurasi klinis.',
  citations: [
    'Pelli DG, Robson JG. Designing a new letter chart for measuring contrast sensitivity. Clin Vision Sci. 1988.',
    'IEC 61966-2-1 sRGB Inverse Luminance Transfer Function for Consumer Displays.',
    'Amsler M. Earliest symptoms of diseases of the macula. Br J Ophthalmol. 1953.',
  ],
  limitations: 'Bukan pemeriksaan mata atau perimetri klinis. Layar tidak dikalibrasi fotometer; tugas ini tidak dapat menyingkirkan glaukoma, gangguan makula, atau kelainan refraksi.',
);

class VisionSuiteScreen extends StatefulWidget {
  final HealtyAppState appState;

  const VisionSuiteScreen({super.key, required this.appState});

  @override
  State<VisionSuiteScreen> createState() => _VisionSuiteScreenState();
}

class _VisionSuiteScreenState extends State<VisionSuiteScreen> {
  VisionSubTest _activeTest = VisionSubTest.contrast;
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
  String _csTargetLetter = 'C';
  List<String> _csChoices = const ['C', 'D', 'H', 'K', 'N', 'R'];
  double _csRightLogCs = 0.0;
  double _csLeftLogCs = 0.0;
  bool _csDone = false;

  // ── Amsler Grid 20x20 ────────────────────────────────────────────────────
  int _amslerEye = 0;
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
  int _jaegerEye = 0; // 0 right, 1 left
  int _jaegerStepIdx = 0; // index into jaegerLevels (14..1)
  int? _jaegerRightBest;
  int? _jaegerLeftBest;
  bool _jaegerDone = false;

  // ── Duochrome Balance (3-Trial Randomized Side Swap) ─────────────────────
  final List<String> _duoRightTrials = [];
  final List<String> _duoLeftTrials = [];
  bool _duoSwapped = false;
  bool _amslerDone = false;
  bool _duoDone = false;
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

  Future<bool> _saveMeasurement({
    required String instrumentId,
    required String sourceType,
    required Map<String, dynamic> result,
    required String journeyLabel,
    String? idOverride,
    String qualityStatus = 'indicative',
    Map<String, dynamic>? extraMeta,
  }) async {
    setState(() {
      _saving = true;
      _saveStatus = null;
      _saveError = null;
    });
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: idOverride ?? generateUuidV4(),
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
      widget.appState.attachScanToJourney(tab: instrumentId, label: journeyLabel);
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
      unawaited(
        _saveMeasurement(
          idOverride: id,
          instrumentId: 'contrast_sensitivity',
          sourceType: 'contrast_plate_response',
          result: {
            'right_log_cs': _csRightLogCs,
            'left_log_cs': _csLeftLogCs,
          },
          journeyLabel:
              'Tugas kontras aplikasi: Ka ${_csRightLogCs.toStringAsFixed(2)} / Ki ${_csLeftLogCs.toStringAsFixed(2)}',
          extraMeta: const {
            'gamma_corrected': true,
            'protocol_mode': 'pelli_robson_6afc',
          },
        ),
      );
    }
  }

  void _resetContrast() {
    setState(() {
      _csEye = 0;
      _csTripletIdx = 0;
      _csLetterPos = 0;
      _csTripletCorrect = 0;
      _csRightTriplets.clear();
      _csLeftTriplets.clear();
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
      if (_jaegerEye == 0) {
        _jaegerEye = 1;
        _jaegerStepIdx = 0;
      } else {
        _jaegerDone = true;
      }
    });
  }

  void _resetJaeger() {
    setState(() {
      _jaegerEye = 0;
      _jaegerStepIdx = 0;
      _jaegerRightBest = null;
      _jaegerLeftBest = null;
      _jaegerMeasurementId = null;
      _jaegerDone = false;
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

  void _scheduleNextVfTrial() {
    if (!_vfRunning || !mounted) return;
    if (_vfTrialIndex >= _vfSchedule.length) {
      final fp = _vfEye == 0 ? _vfRightFp : _vfLeftFp;
      final fl = _vfEye == 0 ? _vfRightFixLoss : _vfLeftFixLoss;
      final summary = summarizeVisualField(
        trials: _vfTrials,
        falsePositives: fp,
        fixationLosses: fl,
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
            },
            journeyLabel:
                'Lapang Pandang: Ka -${r.missedCount} / Ki -${l.missedCount}',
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
      appBar: AppBar(
        title: Text(
          'Tes Penglihatan Lanjutan',
          style: AppTypography.titleLarge.copyWith(color: AppColors.navy800),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        actions: [
          IconButton(
            tooltip: 'Metodologi & Referensi',
            icon: const Icon(Icons.science_outlined, color: AppColors.navy800),
            onPressed: () =>
                showMethodologySheet(context, _visionSuiteMethodology),
          ),
        ],
      ),
      body: Container(
        decoration: const BoxDecoration(gradient: AppColors.canvasGradient),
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
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      _tabPill(VisionSubTest.contrast, 'Kontras'),
                      _tabPill(VisionSubTest.amsler, 'Amsler Grid'),
                      _tabPill(VisionSubTest.jaeger, 'Baca Dekat (Jaeger)'),
                      _tabPill(VisionSubTest.duochrome, 'Duokrom'),
                      _tabPill(VisionSubTest.visualField, 'Lapang Pandang'),
                    ],
                  ),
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
            switch (_activeTest) {
              VisionSubTest.contrast => _buildContrastCard(),
              VisionSubTest.amsler => _buildAmslerCard(),
              VisionSubTest.jaeger => _buildJaegerCard(),
              VisionSubTest.duochrome => _buildDuochromeCard(),
              VisionSubTest.visualField => _buildVisualFieldCard(),
            },
          ],
        ),
      ),
    );
  }

  Widget _tabPill(VisionSubTest test, String label) {
    final selected = _activeTest == test;
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: (_) {
        setState(() {
          _activeTest = test;
          _saveStatus = null;
          _saveError = null;
        });
      },
    );
  }

  Widget _buildContrastCard() {
    final logCs = contrastLogCsLevels[_csTripletIdx];
    final gray = contrastGrayChannel(logCs);

    if (_csDone) {
      final minLogCs = min(_csRightLogCs, _csLeftLogCs);
      final status = minLogCs >= 1.50
          ? IndicativeStatus.normal
          : minLogCs >= 1.20
              ? IndicativeStatus.monitor
              : IndicativeStatus.consult;
      final interp = switch (status) {
        IndicativeStatus.normal =>
          'Skor kontras aplikasi kedua mata (Ka ${_csRightLogCs.toStringAsFixed(2)}, Ki ${_csLeftLogCs.toStringAsFixed(2)}) berada pada rentang baik (≥ 1.50). Tetap periksa mata bila pandangan terasa berkabut atau silau.',
        IndicativeStatus.monitor =>
          'Salah satu mata mencatat sensitivitas kontras ${_csRightLogCs < _csLeftLogCs ? "Kanan" : "Kiri"} (${minLogCs.toStringAsFixed(2)}) sedikit menurun (1.20–1.49). Ulangi di ruangan dengan pencahayaan merata tanpa silau layar.',
        IndicativeStatus.consult =>
          'Sensitivitas kontras di salah satu mata (${minLogCs.toStringAsFixed(2)}) berada di bawah ambang 1.20. Kondisi ini dapat menyertai kekeruhan lensa atau gangguan retina/saraf optik; periksakan ke dokter mata.',
      };
      return ScreeningResultCard(
        title: 'Tugas Persepsi Kontras (Eksploratif)',
        status: status,
        reliability: ReliabilityGrade.medium,
        reliabilityNote: 'Jawaban tugas layar; bukan pengukuran kontras klinis',
        metrics: [
          ScreeningMetricTile(
            label: 'Mata Kanan',
            value: '${_csRightLogCs.toStringAsFixed(2)} logCS',
            sublabel: '${_csRightTriplets.length} triplet',
            accentColor: _csRightLogCs >= 1.50
                ? AppColors.kemenkesGreen
                : _csRightLogCs >= 1.20
                    ? AppColors.amber600
                    : AppColors.triageRed,
          ),
          ScreeningMetricTile(
            label: 'Mata Kiri',
            value: '${_csLeftLogCs.toStringAsFixed(2)} logCS',
            sublabel: '${_csLeftTriplets.length} triplet',
            accentColor: _csLeftLogCs >= 1.50
                ? AppColors.kemenkesGreen
                : _csLeftLogCs >= 1.20
                    ? AppColors.amber600
                    : AppColors.triageRed,
          ),
        ],
        chart: BarComparisonChart(
          title: 'Skor tugas aplikasi per mata',
          items: [
            BarChartItem(
              label: 'Mata Kanan',
              value: _csRightLogCs,
              maxValue: 2.1,
              valueText: _csRightLogCs.toStringAsFixed(2),
              color: AppColors.sky600,
            ),
            BarChartItem(
              label: 'Mata Kiri',
              value: _csLeftLogCs,
              maxValue: 2.1,
              valueText: _csLeftLogCs.toStringAsFixed(2),
              color: AppColors.navy700,
            ),
          ],
        ),
        interpretation: interp,
        whenToSeeDoctor:
            'Penurunan sensitivitas kontras dapat menyertai katarak, gangguan retina, atau saraf optik. Periksakan bila penglihatan terasa berkabut/redup.',
        shareableSummary:
            'Tugas Persepsi Kontras BantuSehat: Ka ${_csRightLogCs.toStringAsFixed(2)} · Ki ${_csLeftLogCs.toStringAsFixed(2)}',
        saving: _saving,
        saveError: _saveError,
        onRetrySave: () => _saveMeasurement(
          idOverride: _csMeasurementId ??= generateUuidV4(),
          instrumentId: 'contrast_sensitivity',
          sourceType: 'contrast_plate_response',
          result: {'right_log_cs': _csRightLogCs, 'left_log_cs': _csLeftLogCs},
          journeyLabel:
              'Tugas kontras aplikasi: Ka ${_csRightLogCs.toStringAsFixed(2)} / Ki ${_csLeftLogCs.toStringAsFixed(2)}',
          extraMeta: const {
            'gamma_corrected': true,
            'protocol_mode': 'pelli_robson_6afc',
          },
        ),
        onRetake: _resetContrast,
        onConsultAi: () {
          widget.appState.attachScanToJourney(
            tab: 'contrast_sensitivity',
            label:
                'Sensitivitas Kontras: Ka ${_csRightLogCs.toStringAsFixed(2)} / Ki ${_csLeftLogCs.toStringAsFixed(2)}',
          );
          widget.appState.prepareChatDraft(
            'Saya baru menyelesaikan tes Sensitivitas Kontras. Mata Kanan: ${_csRightLogCs.toStringAsFixed(2)}, Mata Kiri: ${_csLeftLogCs.toStringAsFixed(2)}. Mohon bantu jelaskan arti hasil ini dan kapan perlu pemeriksaan mata lanjut.',
          );
          widget.appState.setTabIndex(1);
          Navigator.of(context).popUntil((r) => r.isFirst);
        },
      );
    }

    return FrostedGlassCard(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Tugas Persepsi Kontras (Eksploratif)',
            style: AppTypography.titleLarge,
          ),
          const SizedBox(height: 4),
          Text(
            'Mata ${_csEye == 0 ? "Kanan" : "Kiri"} · Tingkat stimulus ${logCs.toStringAsFixed(2)} · Huruf ${_csLetterPos + 1}/3',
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
            height: 152,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.sky200, width: 1.5),
            ),
            alignment: Alignment.center,
            child: Text(
              _csTargetLetter,
              style: TextStyle(
                fontSize: 78,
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

  Widget _buildAmslerCard() {
    final activeMap = _amslerEye == 0 ? _amslerRightMarks : _amslerLeftMarks;
    final ghostSet = _amslerEye == 0 ? _amslerGhostRight : _amslerGhostLeft;
    final rightSum = summarizeAmslerGrid(_amslerRightMarks);
    final leftSum = summarizeAmslerGrid(_amslerLeftMarks);

    if (_amslerDone) {
      final totalMarked = rightSum.markedCount + leftSum.markedCount;
      final status = totalMarked == 0
          ? IndicativeStatus.normal
          : IndicativeStatus.consult;
      final interp = totalMarked == 0
          ? 'Tidak ada distorsi atau bercak hilang yang ditandai pada kedua mata. Ulangi secara berkala terutama bila memiliki faktor risiko makula.'
          : 'Terdapat area tertandai (Kanan: ${rightSum.markedCount} sel, Kiri: ${leftSum.markedCount} sel). Garis bergelombang atau bercak hilang di pusat pandang perlu evaluasi dokter spesialis mata.';
      final id = _amslerMeasurementId ??= generateUuidV4();
      return ScreeningResultCard(
        title: 'Amsler Grid (Makula Sentral · 20×20)',
        status: status,
        reliability: ReliabilityGrade.medium,
        reliabilityNote: 'Pelaporan mandiri pada grid layar 20×20 jarak ~30 cm',
        metrics: [
          ScreeningMetricTile(
            label: 'Mata Kanan',
            value: rightSum.isNormal
                ? 'Normal'
                : '${rightSum.markedCount} sel',
            sublabel: rightSum.isNormal
                ? '0% terpengaruh'
                : '${rightSum.affectedPct}% grid',
            accentColor: rightSum.isNormal
                ? AppColors.kemenkesGreen
                : AppColors.triageRed,
          ),
          ScreeningMetricTile(
            label: 'Mata Kiri',
            value: leftSum.isNormal
                ? 'Normal'
                : '${leftSum.markedCount} sel',
            sublabel: leftSum.isNormal
                ? '0% terpengaruh'
                : '${leftSum.affectedPct}% grid',
            accentColor: leftSum.isNormal
                ? AppColors.kemenkesGreen
                : AppColors.triageRed,
          ),
          ScreeningMetricTile(
            label: 'Kacamata Koreksi',
            value: _amslerUsesLens ? 'Dipakai' : 'Tidak',
            sublabel: 'Saat skrining',
          ),
        ],
        interpretation: interp,
        whenToSeeDoctor:
            'Segera konsultasi ke dokter mata bila garis lurus tampak bergelombang, terputus, atau muncul bercak gelap mendadak di pusat penglihatan.',
        shareableSummary:
            'Amsler Grid 20×20: Ka ${rightSum.isNormal ? "Normal" : "${rightSum.markedCount} sel"} · Ki ${leftSum.isNormal ? "Normal" : "${leftSum.markedCount} sel"}',
        saving: _saving,
        saveError: _saveError,
        onRetrySave: () => _saveMeasurement(
          idOverride: id,
          instrumentId: 'amsler_grid',
          sourceType: 'amsler_grid_response',
          result: {
            'right_normal': rightSum.isNormal,
            'left_normal': leftSum.isNormal,
            'right_distorted_cells': _amslerRightMarks.keys.toList(),
            'left_distorted_cells': _amslerLeftMarks.keys.toList(),
            'right_marks_by_type': rightSum.marksByType,
            'left_marks_by_type': leftSum.marksByType,
            'right_affected_pct': rightSum.affectedPct,
            'left_affected_pct': leftSum.affectedPct,
            'uses_corrective_lens': _amslerUsesLens,
          },
          journeyLabel:
              'Amsler 20×20: Ka ${rightSum.isNormal ? "Normal" : "${rightSum.markedCount} sel"} / Ki ${leftSum.isNormal ? "Normal" : "${leftSum.markedCount} sel"}',
          extraMeta: const {
            'viewing_distance_cm': 30,
            'protocol_mode': 'amsler_20x20',
          },
        ),
        onRetake: () => setState(() {
          _amslerRightMarks.clear();
          _amslerLeftMarks.clear();
          _amslerMeasurementId = null;
          _amslerDone = false;
        }),
        onConsultAi: () {
          widget.appState.attachScanToJourney(
            tab: 'amsler_grid',
            label:
                'Amsler 20×20: Ka ${rightSum.isNormal ? "Normal" : "${rightSum.markedCount} sel"} / Ki ${leftSum.isNormal ? "Normal" : "${leftSum.markedCount} sel"}',
          );
          widget.appState.prepareChatDraft(
            'Saya baru menyelesaikan tes Amsler Grid 20×20. Mata Kanan: ${rightSum.isNormal ? "Normal" : "${rightSum.markedCount} sel tertandai (${rightSum.affectedPct}%)"}, Mata Kiri: ${leftSum.isNormal ? "Normal" : "${leftSum.markedCount} sel tertandai (${leftSum.affectedPct}%)"}. Mohon bantu jelaskan arti hasil ini.',
          );
          widget.appState.setTabIndex(1);
          Navigator.of(context).popUntil((r) => r.isFirst);
        },
      );
    }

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
            'Amsler Grid (Makula Sentral) · 20×20',
            style: AppTypography.titleLarge,
          ),
          const SizedBox(height: 4),
          Text(
            'Fokus pada titik merah di pusat grid pada jarak ~30 cm dengan satu mata. Tandai area yang tampak bergelombang, hilang (skotoma), atau buram.',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              ChoiceChip(
                label: const Text('Mata Kanan'),
                selected: _amslerEye == 0,
                onSelected: (_) => setState(() => _amslerEye = 0),
              ),
              const SizedBox(width: 8),
              ChoiceChip(
                label: const Text('Mata Kiri'),
                selected: _amslerEye == 1,
                onSelected: (_) => setState(() => _amslerEye = 1),
              ),
              const Spacer(),
              IconButton(
                tooltip: 'Mode Hitam/Putih Terbalik',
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
                label: const Text('Bergelombang'),
                selected: _amslerBrush == AmslerMarkType.wavy,
                onSelected: (_) =>
                    setState(() => _amslerBrush = AmslerMarkType.wavy),
              ),
              ChoiceChip(
                label: const Text('Bercak Hilang'),
                selected: _amslerBrush == AmslerMarkType.scotoma,
                onSelected: (_) =>
                    setState(() => _amslerBrush = AmslerMarkType.scotoma),
              ),
              ChoiceChip(
                label: const Text('Buram/Mengecil'),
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
              width: 280,
              height: 280,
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
                      : () {
                          final id = _amslerMeasurementId ??= generateUuidV4();
                          setState(() => _amslerDone = true);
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
                              },
                              journeyLabel:
                                  'Amsler 20×20: Ka ${rightSum.isNormal ? "Normal" : "${rightSum.markedCount} sel"} / Ki ${leftSum.isNormal ? "Normal" : "${leftSum.markedCount} sel"}',
                              extraMeta: const {
                                'viewing_distance_cm': 30,
                                'protocol_mode': 'amsler_20x20',
                              },
                            ),
                          );
                        },
                  child: const Text('Simpan & Lihat Hasil'),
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

        if (_jaegerDone) {
          final rBest = _jaegerRightBest;
          final lBest = _jaegerLeftBest;
          final rLabel = rBest == null ? '> J14' : 'J$rBest';
          final lLabel = lBest == null ? '> J14' : 'J$lBest';
          final worstVal = (rBest == null || lBest == null)
              ? null
              : max(rBest, lBest);
          final worstLabel = worstVal == null ? '> J14' : 'J$worstVal';
          final status = (rBest != null && lBest != null && rBest <= 2 && lBest <= 2)
              ? IndicativeStatus.normal
              : (rBest != null && lBest != null && rBest <= 5 && lBest <= 5)
                  ? IndicativeStatus.monitor
                  : IndicativeStatus.consult;
          final interp = switch (status) {
            IndicativeStatus.normal =>
              'Kedua mata mampu membaca teks dekat hingga ukuran kecil (Ka $rLabel, Ki $lLabel) dengan verifikasi frasa. Tetap periksakan bila mata cepat lelah.',
            IndicativeStatus.monitor =>
              'Kemampuan baca dekat (Ka $rLabel, Ki $lLabel) sedikit berkurang pada huruf kecil. Pastikan jarak baca ~35 cm dan pencahayaan cukup, atau cek refraksi.',
            IndicativeStatus.consult =>
              'Kesulitan membaca teks dekat (Ka $rLabel, Ki $lLabel) bahkan pada huruf sedang/besar. Kondisi ini sering berkaitan dengan presbiopia atau gangguan refraksi dekat; periksakan ke dokter mata atau optometris.',
          };
          final id = _jaegerMeasurementId ??= generateUuidV4();
          final journeyLbl = 'Jaeger: Ka $rLabel / Ki $lLabel';
          return ScreeningResultCard(
            title: 'Tugas Baca Dekat (Eksploratif)',
            status: status,
            reliability: _savedPixelsPerMm != null
                ? ReliabilityGrade.high
                : ReliabilityGrade.medium,
            reliabilityNote: _savedPixelsPerMm != null
                ? 'Kalibrasi kartu tersimpan; verifikasi pemahaman frasa'
                : 'Kalibrasi cepat slider; bukan ukuran visus dekat klinis',
            metrics: [
              ScreeningMetricTile(
                label: 'Ukuran Terburuk',
                value: worstLabel,
                sublabel: worstVal != null
                    ? (jaegerPassages[worstVal]?.mEquivalent ?? '')
                    : 'Tidak terbaca di J14',
                accentColor: status == IndicativeStatus.normal
                    ? AppColors.kemenkesGreen
                    : status == IndicativeStatus.monitor
                        ? AppColors.amber600
                        : AppColors.triageRed,
              ),
              ScreeningMetricTile(
                label: 'Mata Kanan',
                value: rLabel,
                sublabel: rBest != null
                    ? (jaegerPassages[rBest]?.mEquivalent ?? '')
                    : 'Di atas J14',
              ),
              ScreeningMetricTile(
                label: 'Mata Kiri',
                value: lLabel,
                sublabel: lBest != null
                    ? (jaegerPassages[lBest]?.mEquivalent ?? '')
                    : 'Di atas J14',
              ),
            ],
            interpretation: interp,
            whenToSeeDoctor:
                'Konsultasikan bila membaca jarak dekat membuat mata cepat lelah, buram, atau harus menjauhkan ponsel.',
            shareableSummary: 'Baca Dekat Jaeger (4-AFC): Ka $rLabel · Ki $lLabel',
            saving: _saving,
            saveError: _saveError,
            onRetrySave: () => _saveMeasurement(
              idOverride: id,
              instrumentId: 'near_vision_jaeger',
              sourceType: 'jaeger_response',
              result: {
                'right_best_j': rBest ?? 15,
                'left_best_j': lBest ?? 15,
                'pixels_per_mm': double.parse(pixelsPerMm.toStringAsFixed(2)),
              },
              journeyLabel: journeyLbl,
            ),
            onRetake: _resetJaeger,
            onConsultAi: () {
              widget.appState.attachScanToJourney(
                tab: 'near_vision_jaeger',
                label: journeyLbl,
              );
              widget.appState.prepareChatDraft(
                'Saya baru menyelesaikan tes Baca Dekat Jaeger. Mata Kanan: $rLabel, Mata Kiri: $lLabel. Mohon bantu jelaskan arti hasil ini dan kapan perlu kacamata baca/periksa mata.',
              );
              widget.appState.setTabIndex(1);
              Navigator.of(context).popUntil((r) => r.isFirst);
            },
          );
        }

        void saveJaegerIfDone() {
          if (!_jaegerDone) return;
          final rLabel = _jaegerRightBest == null ? '> J14' : 'J$_jaegerRightBest';
          final lLabel = _jaegerLeftBest == null ? '> J14' : 'J$_jaegerLeftBest';
          final id = _jaegerMeasurementId ??= generateUuidV4();
          unawaited(
            _saveMeasurement(
              idOverride: id,
              instrumentId: 'near_vision_jaeger',
              sourceType: 'jaeger_response',
              result: {
                'right_best_j': _jaegerRightBest ?? 15,
                'left_best_j': _jaegerLeftBest ?? 15,
                'pixels_per_mm': double.parse(pixelsPerMm.toStringAsFixed(2)),
              },
              journeyLabel: 'Jaeger: Ka $rLabel / Ki $lLabel',
            ),
          );
        }

        return FrostedGlassCard(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Tes Baca Dekat (Jaeger)', style: AppTypography.titleLarge),
              const SizedBox(height: 4),
              Text(
                'Mata ${_jaegerEye == 0 ? "Kanan" : "Kiri"} · Tingkat J$jLevel (${passage.mEquivalent}) pada jarak ~35 cm.',
                style: AppTypography.bodySmall.copyWith(
                  color: AppColors.navy800,
                  fontWeight: FontWeight.w700,
                ),
              ),
              if (_savedPixelsPerMm == null) ...[
                const SizedBox(height: 8),
                Text(
                  'Tempelkan kartu ATM/KTP (85,6 mm) dan sesuaikan slider hingga lebar kotak cocok:',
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
                'Verifikasi: Frasa mana yang terdapat pada kalimat di atas?',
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
                child: const Text('Teks terlalu kecil / tidak terbaca'),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildDuochromeCard() {
    final rightSum = summarizeDuochromeTrials(
      _duoRightTrials.isEmpty ? const ['equal'] : _duoRightTrials,
    );
    final leftSum = summarizeDuochromeTrials(
      _duoLeftTrials.isEmpty ? const ['equal'] : _duoLeftTrials,
    );

    if (_duoDone) {
      final rPref = _duoRightTrials.isEmpty
          ? 'equal'
          : (_duoRightTrials.length == 1
                ? _duoRightTrials.first
                : rightSum.preference);
      final lPref = _duoLeftTrials.isEmpty
          ? 'equal'
          : (_duoLeftTrials.length == 1
                ? _duoLeftTrials.first
                : leftSum.preference);
      final bothEqual =
          rPref == 'equal' &&
          lPref == 'equal' &&
          rightSum.consistent &&
          leftSum.consistent;
      final status = bothEqual
          ? IndicativeStatus.normal
          : IndicativeStatus.monitor;
      String prefLabel(String p) => switch (p) {
        'red' => 'Merah',
        'green' => 'Hijau',
        _ => 'Seimbang',
      };
      final interp = bothEqual
          ? 'Kedua mata menilai latar merah dan hijau sama jelas secara konsisten, menandakan keseimbangan fokus relatif seimbang pada jarak ini.'
          : 'Terdapat kecenderungan warna pada salah satu atau kedua mata (Ka: ${prefLabel(rPref)}, Ki: ${prefLabel(lPref)}). Merah lebih jelas lazim mengarah pada fokus kurang-koreksi miopia, sedangkan hijau lebih jelas dapat mengarah ke koreksi berlebih. Ini skrining optik non-diagnostik.';
      final id = _duoMeasurementId ??= generateUuidV4();
      final journeyLbl = 'Duokrom: Ka ${prefLabel(rPref)} / Ki ${prefLabel(lPref)}';
      return ScreeningResultCard(
        title: 'Tugas Keseimbangan Duokrom (Merah–Hijau)',
        status: status,
        reliability: (rightSum.consistent && leftSum.consistent)
            ? ReliabilityGrade.high
            : ReliabilityGrade.medium,
        reliabilityNote: (rightSum.consistent && leftSum.consistent)
            ? 'Konsisten pada percobaan ulang dengan sisi ditukar'
            : 'Kurang dari 2 percobaan per mata atau hasil bervariasi',
        metrics: [
          ScreeningMetricTile(
            label: 'Mata Kanan',
            value: prefLabel(rPref),
            sublabel: '${_duoRightTrials.length}/3 percobaan',
            accentColor: rPref == 'equal'
                ? AppColors.kemenkesGreen
                : AppColors.amber600,
          ),
          ScreeningMetricTile(
            label: 'Mata Kiri',
            value: prefLabel(lPref),
            sublabel: '${_duoLeftTrials.length}/3 percobaan',
            accentColor: lPref == 'equal'
                ? AppColors.kemenkesGreen
                : AppColors.amber600,
          ),
          ScreeningMetricTile(
            label: 'Konsistensi',
            value: (rightSum.consistent && leftSum.consistent)
                ? 'Konsisten'
                : 'Bervariasi',
            sublabel: 'Pertukaran acak sisi',
          ),
        ],
        interpretation: interp,
        whenToSeeDoctor:
            'Konsultasikan dengan optometris atau dokter mata bila salah satu warna selalu tampak lebih tajam disertai mata cepat lelah atau sakit kepala saat membaca.',
        shareableSummary:
            'Duokrom Merah–Hijau: Ka ${prefLabel(rPref)} · Ki ${prefLabel(lPref)}',
        saving: _saving,
        saveError: _saveError,
        onRetrySave: () => _saveMeasurement(
          idOverride: id,
          instrumentId: 'duochrome_balance',
          sourceType: 'duochrome_response',
          result: {
            'right_preference': rPref,
            'left_preference': lPref,
            'right_consistent': rightSum.consistent,
            'left_consistent': leftSum.consistent,
            'trials_per_eye': max(
              _duoRightTrials.length,
              _duoLeftTrials.length,
            ),
          },
          journeyLabel: journeyLbl,
          extraMeta: {
            'reliability_grade': (rightSum.consistent && leftSum.consistent)
                ? 'high'
                : 'medium',
          },
        ),
        onRetake: () => setState(() {
          _duoRightTrials.clear();
          _duoLeftTrials.clear();
          _duoMeasurementId = null;
          _duoDone = false;
        }),
        onConsultAi: () {
          widget.appState.attachScanToJourney(
            tab: 'duochrome_balance',
            label: journeyLbl,
          );
          widget.appState.prepareChatDraft(
            'Saya baru menyelesaikan tes Duokrom (keseimbangan merah-hijau). Mata Kanan: ${prefLabel(rPref)}, Mata Kiri: ${prefLabel(lPref)}. Mohon bantu jelaskan arti hasil ini untuk kacamata/refraksi.',
          );
          widget.appState.setTabIndex(1);
          Navigator.of(context).popUntil((r) => r.isFirst);
        },
      );
    }

    final redPanel = Expanded(
      child: Container(
        height: 124,
        color: const Color(0xFFD32F2F),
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
    final greenPanel = Expanded(
      child: Container(
        height: 124,
        color: const Color(0xFF2E7D32),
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

    return FrostedGlassCard(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Tes Duokrom (Keseimbangan Merah-Hijau · 3 Trial)',
            style: AppTypography.titleLarge,
          ),
          const SizedBox(height: 6),
          Text(
            'Amati cincin ganda hitam di kedua sisi. Catat hingga 3 kali per mata (sisi merah & hijau ditukar acak untuk cek konsistensi).',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: Row(
              children: _duoSwapped
                  ? [greenPanel, redPanel]
                  : [redPanel, greenPanel],
            ),
          ),
          const SizedBox(height: 12),
          _buildDuochromeEyeRow(
            'Mata Kanan (${_duoRightTrials.length}/3 · ${rightSum.consistent ? "Konsisten" : "Catat ≥2x"})',
            _duoRightTrials.isEmpty ? 'equal' : _duoRightTrials.last,
            (v) => setState(() {
              if (_duoRightTrials.length >= 3) _duoRightTrials.clear();
              _duoRightTrials.add(v);
              _duoSwapped = !_duoSwapped;
            }),
          ),
          const SizedBox(height: 8),
          _buildDuochromeEyeRow(
            'Mata Kiri (${_duoLeftTrials.length}/3 · ${leftSum.consistent ? "Konsisten" : "Catat ≥2x"})',
            _duoLeftTrials.isEmpty ? 'equal' : _duoLeftTrials.last,
            (v) => setState(() {
              if (_duoLeftTrials.length >= 3) _duoLeftTrials.clear();
              _duoLeftTrials.add(v);
              _duoSwapped = !_duoSwapped;
            }),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _saving
                ? null
                : () {
                    final rPref = _duoRightTrials.isEmpty
                        ? 'equal'
                        : (_duoRightTrials.length == 1
                              ? _duoRightTrials.first
                              : rightSum.preference);
                    final lPref = _duoLeftTrials.isEmpty
                        ? 'equal'
                        : (_duoLeftTrials.length == 1
                              ? _duoLeftTrials.first
                              : leftSum.preference);
                    final id = _duoMeasurementId ??= generateUuidV4();
                    setState(() => _duoDone = true);
                    unawaited(
                      _saveMeasurement(
                        idOverride: id,
                        instrumentId: 'duochrome_balance',
                        sourceType: 'duochrome_response',
                        result: {
                          'right_preference': rPref,
                          'left_preference': lPref,
                          'right_consistent': rightSum.consistent,
                          'left_consistent': leftSum.consistent,
                          'trials_per_eye': max(
                            _duoRightTrials.length,
                            _duoLeftTrials.length,
                          ),
                        },
                        journeyLabel: 'Duokrom: Ka $rPref / Ki $lPref',
                        extraMeta: {
                          'reliability_grade':
                              (rightSum.consistent && leftSum.consistent)
                              ? 'high'
                              : 'medium',
                        },
                      ),
                    );
                  },
            child: const Text('Simpan & Lihat Hasil'),
          ),
        ],
      ),
    );
  }

  Widget _buildDuochromeEyeRow(
    String label,
    String current,
    ValueChanged<String> onTap,
  ) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: AppTypography.titleMedium),
        const SizedBox(height: 6),
        Wrap(
          spacing: 8,
          children: [
            ChoiceChip(
              label: const Text('Merah Lebih Jelas'),
              selected: current == 'red',
              onSelected: (_) => onTap('red'),
            ),
            ChoiceChip(
              label: const Text('Sama Jelas'),
              selected: current == 'equal',
              onSelected: (_) => onTap('equal'),
            ),
            ChoiceChip(
              label: const Text('Hijau Lebih Jelas'),
              selected: current == 'green',
              onSelected: (_) => onTap('green'),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildVisualFieldCard() {
    if (_vfDone && _vfRightSummary != null && _vfLeftSummary != null) {
      final r = _vfRightSummary!;
      final l = _vfLeftSummary!;
      final totalMissed = r.missedCount + l.missedCount;
      final totalFixLoss = r.fixationLosses + l.fixationLosses;
      final fixLossRate = totalFixLoss / 4.0;
      final rel = (r.reliabilityGrade == 'low' || l.reliabilityGrade == 'low')
          ? ReliabilityGrade.low
          : (r.reliabilityGrade == 'medium' || l.reliabilityGrade == 'medium')
          ? ReliabilityGrade.medium
          : ReliabilityGrade.high;
      final status = (totalMissed == 0 && fixLossRate <= 0.2)
          ? IndicativeStatus.normal
          : totalMissed <= 2
              ? IndicativeStatus.monitor
              : IndicativeStatus.consult;
      final interp = switch (status) {
        IndicativeStatus.normal =>
          'Seluruh stimulus di keempat kuadran terdeteksi baik pada kedua mata dengan fiksasi stabil. Tetap periksa mata rutin terutama bila memiliki faktor risiko glaukoma.',
        IndicativeStatus.monitor =>
          'Terdapat $totalMissed stimulus yang terlewat atau kehilangan fiksasi ($totalFixLoss). Coba ulangi di ruangan redup sambil menjaga pandangan tetap lurus ke tanda + tengah.',
        IndicativeStatus.consult =>
          'Terdapat $totalMissed stimulus terlewat (Ka ${r.missedCount}/${r.totalStimuli}, Ki ${l.missedCount}/${l.totalStimuli}). Temuan ini perlu dikonfirmasi dengan perimetri klinis oleh dokter spesialis mata.',
      };
      final id = _vfMeasurementId ??= generateUuidV4();
      final journeyLbl =
          'Lapang Pandang: Ka -${r.missedCount} / Ki -${l.missedCount}';
      return ScreeningResultCard(
        title: 'Tugas Deteksi Stimulus di Layar (Eksploratif)',
        status: status,
        reliability: rel,
        reliabilityNote:
            'FP Ka ${r.falsePositives} / Ki ${l.falsePositives} · Fixation Loss Ka ${r.fixationLosses} / Ki ${l.fixationLosses}',
        metrics: [
          ScreeningMetricTile(
            label: 'Total Stimulus Terlewat',
            value: '$totalMissed',
            sublabel: 'dari ${r.totalStimuli + l.totalStimuli} paparan',
            accentColor: totalMissed == 0
                ? AppColors.kemenkesGreen
                : totalMissed <= 2
                    ? AppColors.amber600
                    : AppColors.triageRed,
          ),
          ScreeningMetricTile(
            label: 'Terlewat Kanan',
            value: '${r.missedCount}/${r.totalStimuli}',
            sublabel: 'RT ${r.medianRtMs} ms',
          ),
          ScreeningMetricTile(
            label: 'Terlewat Kiri',
            value: '${l.missedCount}/${l.totalStimuli}',
            sublabel: 'RT ${l.medianRtMs} ms',
          ),
        ],
        chart: QuadrantHeatmapChart(
          title: 'Peta Persentase Terlihat Per Kuadran',
          rightSeenRatio: r.seenRatioByQuadrant,
          leftSeenRatio: l.seenRatioByQuadrant,
        ),
        interpretation: interp,
        whenToSeeDoctor:
            'Segera konsultasi ke dokter mata bila merasa lapang pandang menyempit, sering menabrak benda di samping, atau memiliki riwayat glaukoma.',
        shareableSummary:
            'Lapang Pandang 20-Trial: Ka terlewat ${r.missedCount}/${r.totalStimuli}, Ki terlewat ${l.missedCount}/${l.totalStimuli} (Reliabilitas: ${reliabilityLabel(rel)}).',
        saving: _saving,
        saveError: _saveError,
        onRetrySave: () => _saveMeasurement(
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
          },
          journeyLabel: journeyLbl,
          extraMeta: {'reliability_grade': reliabilityCode(rel)},
        ),
        onRetake: () => _startVisualFieldEye(0),
        onConsultAi: () {
          widget.appState.attachScanToJourney(
            tab: 'visual_field_screening',
            label: journeyLbl,
          );
          widget.appState.prepareChatDraft(
            'Saya baru menyelesaikan skrining Lapang Pandang (20 trial per mata). Total stimulus terlewat: $totalMissed (Kanan ${r.missedCount}/${r.totalStimuli}, Kiri ${l.missedCount}/${l.totalStimuli}, Reliabilitas: ${reliabilityLabel(rel)}). Mohon bantu jelaskan arti hasil ini.',
          );
          widget.appState.setTabIndex(1);
          Navigator.of(context).popUntil((r) => r.isFirst);
        },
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
            'Skrining Lapang Pandang Sentral (20 Trial · 4 Kuadran)',
            style: AppTypography.titleLarge,
          ),
          const SizedBox(height: 6),
          Text(
            'Fokus terus pada tanda + di tengah. Tekan "Kilat Terlihat!" saat titik muncul di sudut, '
            'atau tekan "Tanda + Biru" bila tanda + tengah menyala biru (uji fiksasi).',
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
                    ? 'Mulai Mata Kanan (20 Trial)'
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
