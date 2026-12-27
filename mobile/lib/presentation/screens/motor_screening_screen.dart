import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:sensors_plus/sensors_plus.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../early_detection/answer_thumbnail.dart';
import '../../domain/services/early_detection/motor_answer_sheets.dart';
import '../../domain/services/motor_assessment_service.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/guided_gate.dart';
import '../widgets/early_detection/guided_progress.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/early_detection/test_guide_card.dart';
import '../../domain/services/early_detection/guided_steps.dart';
import '../../domain/services/early_detection/test_guides.dart';
import '../widgets/early_detection/spiral_trace_painter.dart';
import '../widgets/early_detection/trace_gesture_surface.dart';
import '../widgets/screening_charts.dart';
import '../widgets/motor/spiral_result_view.dart';
import '../widgets/motor/tapping_result_view.dart';
import '../widgets/screening_flow_shell.dart';
import '../widgets/healty_app_bar.dart';
import '../../domain/entities/chat_result_context.dart';
import '../../domain/entities/soap_save_entities.dart';

enum _MotorTab { spiral, tapping, romberg }

/// Suite skrining motorik & keseimbangan indikatif (non-diagnostik):
/// 1. Spiral Archimedes v2 (Kanan/Kiri, proyeksi putaran terdekat, warna error per titik, FFT 3-12 Hz)
/// 2. Dual-Pad Alternating Finger Tapping 10s (MDS-UPDRS-inspired: 5-bin kelelahan, slope, hesitasi, asimetri)
/// 3. Keseimbangan Statis Modified Romberg 2D Posturography (countdown audio/haptik, ML/AP RMS, elips 95%, Statokinesigram)
class MotorScreeningScreen extends StatefulWidget {
  final HealtyAppState appState;

  const MotorScreeningScreen({super.key, required this.appState});

  @override
  State<MotorScreeningScreen> createState() => _MotorScreeningScreenState();
}

class _MotorScreeningScreenState extends State<MotorScreeningScreen> {
  static const _audioChannel = MethodChannel('id.healty.mobile/audio_tone');

  _MotorTab _tab = _MotorTab.spiral;
  bool _saving = false;
  String? _saveError;
  List<HealthMeasurementEntity> _history = const [];
  String? _lastMeasurementId;
  String? _lastInstrumentId;
  String? _lastSourceType;
  String? _lastJourneyLabel;
  Map<String, dynamic>? _lastResultPayload;
  Map<String, dynamic>? _lastMetadataPayload;

  // --- 1. Spiral Archimedes v2 ---
  static const double _spiralCanvasSize = 264.0;
  // Dimulai langsung di tangan kanan; sistem yang memindahkan ke tangan kiri lalu ke hasil.
  GuidedPhase _spiralPhase = GuidedPhase.right;
  String get _spiralHand =>
      phaseSide(_spiralPhase) == GuidedSide.left ? 'left' : 'right';
  final _traceRevision = ValueNotifier<int>(0);
  final List<SpiralPoint> _spiralRightTrace = [];
  final List<SpiralPoint> _spiralLeftTrace = [];
  List<SpiralPoint> get _spiralPoints =>
      _spiralHand == 'right' ? _spiralRightTrace : _spiralLeftTrace;
  SpiralSummary? _spiralRight;
  SpiralSummary? _spiralLeft;
  int _spiralRightPointCount = 0;
  int _spiralLeftPointCount = 0;

  // --- 2. Dual-Pad Alternating Finger Tapping ---
  String _tapHand = 'right';
  bool _tapRunning = false;
  int _tapRemainingSec = 10;
  int _expectedPad = 0; // 0 left pad, 1 right pad
  final List<int> _tapTimestamps = [];
  Timer? _tapTimer;
  TappingSummary? _tapRight;
  TappingSummary? _tapLeft;

  // --- 3. Modified Romberg 2D Posturography ---
  // phase: 0 idle, 1 countdown open, 2 capture open, 3 countdown closed, 4 capture closed, 5 done
  int _rombergPhase = 0;
  int _rombergCountdown = 3;
  int _rombergSecLeft = 15;
  Timer? _rombergTimer;
  StreamSubscription<UserAccelerometerEvent>? _accelSub;
  StreamSubscription<GyroscopeEvent>? _gyroSub;
  final List<({double ml, double ap})> _openSamples = [];
  final List<({double ml, double ap})> _closedSamples = [];
  final List<double> _openGyroMags = [];
  final List<double> _closedGyroMags = [];
  Posturography2DSummary? _openPosture;
  Posturography2DSummary? _closedPosture;
  double? _rombergRatio;

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  @override
  void dispose() {
    _tapTimer?.cancel();
    _rombergTimer?.cancel();
    _accelSub?.cancel();
    _gyroSub?.cancel();
    _traceRevision.dispose();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await Future.wait([
        widget.appState.getHealthMeasurementHistory(
          instrumentId: 'spiral_drawing',
          limit: 4,
        ),
        widget.appState.getHealthMeasurementHistory(
          instrumentId: 'finger_tapping',
          limit: 4,
        ),
        widget.appState.getHealthMeasurementHistory(
          instrumentId: 'balance_romberg',
          limit: 4,
        ),
      ]);
      final merged = rows.expand((e) => e).toList()
        ..sort((a, b) => b.measuredAt.compareTo(a.measuredAt));
      if (mounted) setState(() => _history = merged);
    } catch (_) {}
  }

  Future<void> _beep(int hz, int durationMs) async {
    try {
      HapticFeedback.mediumImpact();
      await _audioChannel.invokeMethod('playTone', {
        'frequencyHz': hz,
        'ear': 'both',
        'amplitude': 0.16,
        'durationMs': durationMs,
      });
    } catch (_) {}
  }

  Future<void> _persistMotorMeasurement({
    required String id,
    required String instrumentId,
    required String sourceType,
    required String journeyLabel,
    required Map<String, dynamic> result,
    required Map<String, dynamic> metadata,
  }) async {
    _lastMeasurementId = id;
    _lastInstrumentId = instrumentId;
    _lastSourceType = sourceType;
    _lastJourneyLabel = journeyLabel;
    _lastResultPayload = result;
    _lastMetadataPayload = metadata;

    setState(() {
      _saving = true;
      _saveError = null;
    });
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: instrumentId,
          sourceType: sourceType,
          measuredAt: DateTime.now().toUtc(),
          protocolVersion: 'motor-suite-v2.0',
          algorithmVersion: 'motor-kinematics-2.0',
          qualityStatus: 'indicative',
          result: result,
          metadata: {'platform': 'android', ...metadata},
        ),
      );
      widget.appState.attachScanToJourney(
        tab: instrumentId,
        label: journeyLabel,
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

  Future<void> _saveMotorMeasurement({
    required String instrumentId,
    required String sourceType,
    required String journeyLabel,
    required Map<String, dynamic> result,
    required Map<String, dynamic> metadata,
  }) async {
    await _persistMotorMeasurement(
      id: generateUuidV4(),
      instrumentId: instrumentId,
      sourceType: sourceType,
      journeyLabel: journeyLabel,
      result: result,
      metadata: metadata,
    );
  }

  Future<void> _retrySaveLastResult() async {
    if (_lastMeasurementId == null ||
        _lastInstrumentId == null ||
        _lastSourceType == null ||
        _lastJourneyLabel == null ||
        _lastResultPayload == null ||
        _lastMetadataPayload == null) {
      return;
    }
    await _persistMotorMeasurement(
      id: _lastMeasurementId!,
      instrumentId: _lastInstrumentId!,
      sourceType: _lastSourceType!,
      journeyLabel: _lastJourneyLabel!,
      result: _lastResultPayload!,
      metadata: _lastMetadataPayload!,
    );
  }

  void _consultAi({
    required String tab,
    required String journeyLabel,
    required String prompt,
  }) {
    widget.appState.attachScanToJourney(tab: tab, label: journeyLabel);
    widget.appState.prepareChatDraft(
      prompt,
      resultContext: ChatResultContext.of(
        journeyLabel,
        SoapSources(measurementRecordIds: [?_lastMeasurementId]),
      ),
    );
    Navigator.of(context).popUntil((r) => r.isFirst);
  }

  Future<void> _cancelRomberg() async {
    _rombergTimer?.cancel();
    await _accelSub?.cancel();
    await _gyroSub?.cancel();
    if (!mounted) return;
    setState(() {
      _rombergPhase = 0;
    });
  }

  void _switchTab(_MotorTab next) {
    if (_tab == next) return;
    _tapTimer?.cancel();
    _rombergTimer?.cancel();
    _accelSub?.cancel();
    _gyroSub?.cancel();
    setState(() {
      _tab = next;
      _tapRunning = false;
      if (_rombergPhase >= 1 && _rombergPhase <= 4) {
        _rombergPhase = 0;
      }
    });
  }

  void _recordSpiralPoint(Offset position) {
    // Ignore positions outside the drawing surface after the finger leaves it.
    if (!(Offset.zero & const Size.square(_spiralCanvasSize)).contains(
      position,
    )) {
      return;
    }
    _spiralPoints.add(
      SpiralPoint(
        x: position.dx,
        y: position.dy,
        timestampMs: DateTime.now().millisecondsSinceEpoch,
      ),
    );
    _traceRevision.value++;
  }

  // ==================== 1. SPIRAL ARCHIMEDES V2 ====================
  Future<void> _analyzeAndSaveSpiral() async {
    if (_spiralPoints.length < 10) return;
    final summary = analyzeArchimedesSpiral(
      points: _spiralPoints,
      centerX: _spiralCanvasSize / 2,
      centerY: _spiralCanvasSize / 2,
    );
    if (summary.durationMs < 500) {
      setState(() {
        _saveError = 'Tarikan spiral terlalu cepat (< 0,5 detik). Gambarlah lebih perlahan agar tremor dapat dianalisis.';
      });
      return;
    }
    final capturedCount = _spiralPoints.length;
    final drawn = List<SpiralPoint>.of(_spiralPoints);
    final hand = _spiralHand;
    setState(() {
      _spiralPhase = nextPhase(_spiralPhase);
      if (hand == 'right') {
        _spiralRight = summary;
        _spiralRightPointCount = capturedCount;
      } else {
        _spiralLeft = summary;
        _spiralLeftPointCount = capturedCount;
      }
    });
    final asym = (_spiralRight != null && _spiralLeft != null)
        ? computeAsymmetryPct(
            _spiralRight!.meanRadialErrorPx,
            _spiralLeft!.meanRadialErrorPx,
          )
        : null;
    final spiralImage = await paintToPngDataUri(
      (c, s) => paintSpiralTrace(c, s, drawn, _spiralCanvasSize),
      size: 160,
    );
    await _saveMotorMeasurement(
      instrumentId: 'spiral_drawing',
      sourceType: 'touch_spiral',
      journeyLabel:
          'Gambar Spiral ($hand): simpangan ${summary.meanRadialErrorPx} px, getaran ${summary.dominantTremorHz} Hz',
      result: {
        'hand_side': hand,
        'mean_radial_error_px': summary.meanRadialErrorPx,
        'rms_radial_error_px': summary.rmsRadialErrorPx,
        'max_radial_error_px': summary.maxRadialErrorPx,
        'duration_ms': summary.durationMs,
        'mean_speed_px_s': summary.meanSpeedPxPerSec,
        'speed_cv_pct': summary.speedCvPct,
        'dominant_tremor_hz': summary.dominantTremorHz,
        'tremor_band_ratio': summary.tremorBandRatio,
        'answer_sheet': buildSpiralAnswerSheet(
          hand,
          summary,
          capturedCount,
          image: spiralImage,
        ),
        'asymmetry_pct': ?asym,
      },
      metadata: {
        'hand_side': hand,
        'point_count': capturedCount,
        'reliability_grade': capturedCount >= 40 ? 'high' : 'medium',
      },
    );
  }

  // ==================== 2. DUAL-PAD FINGER TAPPING ====================
  void _startTapping() {
    _tapTimer?.cancel();
    setState(() {
      _tapRunning = true;
      _tapRemainingSec = 10;
      _expectedPad = 0;
      _tapTimestamps.clear();
      _saveError = null;
    });
    _tapTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_tapRemainingSec <= 1) {
        timer.cancel();
        _finishTapping();
      } else {
        setState(() => _tapRemainingSec--);
      }
    });
  }

  void _recordTap(int padIdx) {
    if (!_tapRunning || padIdx != _expectedPad) return;
    HapticFeedback.selectionClick();
    _tapTimestamps.add(DateTime.now().millisecondsSinceEpoch);
    setState(() => _expectedPad = padIdx == 0 ? 1 : 0);
  }

  Future<void> _finishTapping() async {
    _tapTimer?.cancel();
    final summary = analyzeFingerTapping(_tapTimestamps, durationSec: 10);
    setState(() {
      _tapRunning = false;
      if (_tapHand == 'right') {
        _tapRight = summary;
      } else {
        _tapLeft = summary;
      }
    });
    final asym = (_tapRight != null && _tapLeft != null)
        ? computeAsymmetryPct(
            _tapRight!.totalTaps.toDouble(),
            _tapLeft!.totalTaps.toDouble(),
          )
        : null;
    await _saveMotorMeasurement(
      instrumentId: 'finger_tapping',
      sourceType: 'touch_tapping',
      journeyLabel:
          'Ketuk Jari ($_tapHand): ${summary.totalTaps} ketukan (${summary.frequencyHz} Hz), kestabilan ${summary.itiCvPct}%',
      result: {
        'hand_side': _tapHand,
        'total_taps': summary.totalTaps,
        'frequency_hz': summary.frequencyHz,
        'mean_iti_ms': summary.meanItiMs,
        'iti_cv_pct': summary.itiCvPct,
        'fatigue_ratio': summary.fatigueRatio,
        'fatigue_slope_per_bin': summary.fatigueSlopePerBin,
        'hesitation_count': summary.hesitationCount,
        'bin_counts_5': summary.binCounts5,
        'answer_sheet': buildTappingAnswerSheet(_tapHand, summary),
        'asymmetry_pct': ?asym,
      },
      metadata: {
        'hand_side': _tapHand,
        'reliability_grade': summary.totalTaps >= 12 ? 'high' : 'medium',
      },
    );
  }

  // ==================== 3. MODIFIED ROMBERG 2D POSTUROGRAPHY ====================
  Future<void> _startRombergPhase({required bool eyesClosed}) async {
    _rombergTimer?.cancel();
    await _accelSub?.cancel();
    await _gyroSub?.cancel();

    setState(() {
      _rombergPhase = eyesClosed ? 3 : 1;
      _rombergCountdown = 3;
      _rombergSecLeft = 15;
      _saveError = null;
      if (!eyesClosed) {
        _openSamples.clear();
        _openGyroMags.clear();
        _closedSamples.clear();
        _closedGyroMags.clear();
        _openPosture = null;
        _closedPosture = null;
        _rombergRatio = null;
      } else {
        _closedSamples.clear();
        _closedGyroMags.clear();
      }
    });

    await _beep(660, 140);
    _rombergTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_rombergCountdown > 1) {
        setState(() => _rombergCountdown--);
        _beep(660, 120);
      } else {
        timer.cancel();
        _beginRombergCapture(eyesClosed: eyesClosed);
      }
    });
  }

  void _beginRombergCapture({required bool eyesClosed}) {
    _beep(880, 220);
    setState(() {
      _rombergPhase = eyesClosed ? 4 : 2;
      _rombergSecLeft = 15;
    });

    _accelSub =
        userAccelerometerEventStream(
          samplingPeriod: SensorInterval.gameInterval,
        ).listen((e) {
          final pt = (ml: e.x, ap: e.z);
          if (eyesClosed) {
            _closedSamples.add(pt);
          } else {
            _openSamples.add(pt);
          }
        }, onError: (_) {});

    _gyroSub = gyroscopeEventStream(samplingPeriod: SensorInterval.gameInterval)
        .listen((e) {
          final mag = math.sqrt(e.x * e.x + e.y * e.y + e.z * e.z);
          if (eyesClosed) {
            _closedGyroMags.add(mag);
          } else {
            _openGyroMags.add(mag);
          }
        }, onError: (_) {});

    _rombergTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_rombergSecLeft <= 1) {
        timer.cancel();
        _completeRombergCapture(eyesClosed: eyesClosed);
      } else {
        setState(() => _rombergSecLeft--);
      }
    });
  }

  Future<void> _completeRombergCapture({required bool eyesClosed}) async {
    await _accelSub?.cancel();
    await _gyroSub?.cancel();
    await _beep(1040, 280);

    if (!eyesClosed) {
      final gyroRms = _openGyroMags.isEmpty
          ? null
          : computeAxisRms(_openGyroMags);
      final openSummary = analyzePosturography2D(
        _openSamples,
        gyroRms: gyroRms,
      );
      setState(() {
        _openPosture = openSummary;
        _rombergPhase = 0; // ready for Eyes Closed button
      });
      return;
    }

    final gyroRms = _closedGyroMags.isEmpty
        ? null
        : computeAxisRms(_closedGyroMags);
    final closedSummary = analyzePosturography2D(
      _closedSamples,
      gyroRms: gyroRms,
    );
    final openSummary =
        _openPosture ??
        const Posturography2DSummary(
          mlRms: 0.05,
          apRms: 0.05,
          combinedRms: 0.05,
          swayPathLength: 0,
          swayArea95: 0,
        );
    final ratio = computeRombergSwayRatio(
      eyesOpenRms: openSummary.combinedRms,
      eyesClosedRms: closedSummary.combinedRms,
    );
    setState(() {
      _closedPosture = closedSummary;
      _rombergRatio = ratio;
      _rombergPhase = 5;
    });

    await _saveMotorMeasurement(
      instrumentId: 'balance_romberg',
      sourceType: 'imu_balance',
      journeyLabel:
          'Tes Keseimbangan: rasio ${ratio.toStringAsFixed(2)}× (Area goyangan ${closedSummary.swayArea95})',
      result: {
        'eyes_open_rms': openSummary.combinedRms,
        'eyes_closed_rms': closedSummary.combinedRms,
        'romberg_ratio': ratio,
        'eyes_open_ml_rms': openSummary.mlRms,
        'eyes_open_ap_rms': openSummary.apRms,
        'eyes_closed_ml_rms': closedSummary.mlRms,
        'eyes_closed_ap_rms': closedSummary.apRms,
        'eyes_open_area95': openSummary.swayArea95,
        'eyes_closed_area95': closedSummary.swayArea95,
        'eyes_closed_path_length': closedSummary.swayPathLength,
        'gyro_rms': ?closedSummary.gyroRms,
        'answer_sheet': buildBalanceAnswerSheet(
          openArea: openSummary.swayArea95,
          closedArea: closedSummary.swayArea95,
          ratio: ratio,
        ),
      },
      metadata: {
        'open_samples': _openSamples.length,
        'closed_samples': _closedSamples.length,
        'gyro_sample_count': _closedGyroMags.length,
        'reliability_grade':
            (_openSamples.length >= 150 && _closedSamples.length >= 150)
            ? 'high'
            : 'medium',
      },
    );
  }

  ScreeningStage get _stage {
    switch (_tab) {
      case _MotorTab.spiral:
        if (_spiralPhase == GuidedPhase.done) return ScreeningStage.result;
        return _spiralPoints.isNotEmpty
            ? ScreeningStage.active
            : ScreeningStage.prepare;
      case _MotorTab.tapping:
        final current = _tapHand == 'right' ? _tapRight : _tapLeft;
        if (_tapRunning) return ScreeningStage.active;
        return current != null ? ScreeningStage.result : ScreeningStage.prepare;
      case _MotorTab.romberg:
        if (_rombergPhase == 5) return ScreeningStage.result;
        return _rombergPhase > 0
            ? ScreeningStage.active
            : ScreeningStage.prepare;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: HealtyAppBar(
        title: 'Tes Gerak & Keseimbangan',
        actions: const [ScreeningEvidenceButton(EvidenceTopic.motor)],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 28),
        children: [
          ScreeningStageStepper(current: _stage, includePractice: false),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ChoiceChip(
                label: const Text('Gambar Spiral'),
                selected: _tab == _MotorTab.spiral,
                onSelected: (_) => _switchTab(_MotorTab.spiral),
              ),
              ChoiceChip(
                label: const Text('Ketuk Jari'),
                selected: _tab == _MotorTab.tapping,
                onSelected: (_) => _switchTab(_MotorTab.tapping),
              ),
              ChoiceChip(
                label: const Text('Keseimbangan'),
                selected: _tab == _MotorTab.romberg,
                onSelected: (_) => _switchTab(_MotorTab.romberg),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (_tab == _MotorTab.spiral) _buildSpiralSection(),
          if (_tab == _MotorTab.tapping) _buildTappingSection(),
          if (_tab == _MotorTab.romberg) _buildRombergSection(),
          const SizedBox(height: 18),
          _buildHistoryCard(),
        ],
      ),
    );
  }

  void _advanceSpiral() =>
      setState(() => _spiralPhase = nextPhase(_spiralPhase));

  void _restartSpiral() => setState(() {
    _spiralRight = null;
    _spiralLeft = null;
    _spiralRightTrace.clear();
    _spiralLeftTrace.clear();
    _spiralPhase = GuidedPhase.right;
  });

  Widget _buildSpiralSection() {
    final asym = (_spiralRight != null && _spiralLeft != null)
        ? computeAsymmetryPct(
            _spiralRight!.meanRadialErrorPx,
            _spiralLeft!.meanRadialErrorPx,
          )
        : null;
    final Widget body;
    if (isReadyPhase(_spiralPhase)) {
      body = GuidedGate(
        test: GuidedTestId.spiral,
        side: phaseSide(_spiralPhase) ?? GuidedSide.left,
        onReady: _advanceSpiral,
      );
    } else if (_spiralPhase == GuidedPhase.done) {
      body = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final hand in const ['right', 'left']) ...[
            _buildSpiralHandResult(hand, asym),
            const SizedBox(height: 14),
          ],
        ],
      );
    } else {
      body = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const TestGuideCard(id: TestGuideId.spiral, compact: true),
          const SizedBox(height: 14),
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Tangan ${_spiralHand == 'right' ? 'kanan' : 'kiri'} · langkah ${_spiralHand == 'right' ? 1 : 2} dari 2',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.sky600,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'Tes Gambar Spiral (Mengukur Getaran Tangan)',
                  style: AppTypography.titleMedium,
                ),
                const SizedBox(height: 6),
                Text(
                  'Gambar dengan tangan ${_spiralHand == 'right' ? 'kanan' : 'kiri'}: ikuti garis spiral dari tengah ke luar dalam satu tarikan halus. '
                  'Warna garis menunjukkan seberapa jauh goresan melenceng (hijau <6px, kuning 6–14px, merah >14px).',
                  style: AppTypography.bodySmall,
                ),
                const SizedBox(height: 10),
                const SizedBox(height: 12),
                Center(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: TraceGestureSurface(
                      key: const Key('motor-spiral-canvas'),
                      onStart: (position) {
                        setState(() => _spiralPoints.clear());
                        _recordSpiralPoint(position);
                      },
                      onMove: _recordSpiralPoint,
                      onFinish: () => setState(() {}),
                      child: Container(
                        width: _spiralCanvasSize,
                        height: _spiralCanvasSize,
                        clipBehavior: Clip.hardEdge,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(
                            color: AppColors.sky300,
                            width: 1.5,
                          ),
                        ),
                        child: RepaintBoundary(
                          child: CustomPaint(
                            painter: SpiralTracePainter(
                              points: _spiralPoints,
                              pointErrorsPx: const [],
                              repaint: _traceRevision,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: _spiralPoints.isEmpty
                            ? null
                            : () => setState(() => _spiralPoints.clear()),
                        child: const Text('Ulangi Gambar'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: FilledButton(
                        onPressed: _spiralPoints.length >= 10
                            ? _analyzeAndSaveSpiral
                            : null,
                        child: const Text('Analisis & Simpan'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  _spiralHand == 'right'
                      ? 'Setelah disimpan, sistem lanjut ke tangan kiri.'
                      : 'Setelah disimpan, hasil kedua tangan ditampilkan.',
                  style: AppTypography.caption,
                ),
              ],
            ),
          ),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GuidedProgress(kind: GuidedKind.hand, phase: _spiralPhase),
        const SizedBox(height: 14),
        body,
      ],
    );
  }

  /// Goresan dan hasil satu tangan di layar akhir; kedua tangan tampil bersamaan.
  Widget _buildSpiralHandResult(String hand, double? asym) {
    final summary = hand == 'right' ? _spiralRight : _spiralLeft;
    if (summary == null) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Container(
              width: _spiralCanvasSize,
              height: _spiralCanvasSize,
              clipBehavior: Clip.hardEdge,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AppColors.sky300, width: 1.5),
              ),
              child: CustomPaint(
                painter: SpiralTracePainter(
                  points: hand == 'right'
                      ? _spiralRightTrace
                      : _spiralLeftTrace,
                  pointErrorsPx: summary.pointErrorsPx,
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 10),
        SpiralResultView(
          activeSummary: summary,
          asym: asym,
          lastInstrumentId: _lastInstrumentId,
          lastMeasurementId: _lastMeasurementId,
          saveError: _saveError,
          saving: _saving,
          spiralHand: hand,
          spiralLeftPointCount: _spiralLeftPointCount,
          spiralRightPointCount: _spiralRightPointCount,
          onRetrySave: _retrySaveLastResult,
          onRetake: _restartSpiral,
          appState: widget.appState,
        ),
      ],
    );
  }

  Widget _buildTappingSection() {
    final activeSummary = _tapHand == 'right' ? _tapRight : _tapLeft;
    final asym = (_tapRight != null && _tapLeft != null)
        ? computeAsymmetryPct(
            _tapRight!.totalTaps.toDouble(),
            _tapLeft!.totalTaps.toDouble(),
          )
        : null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Tes Ketuk Jari (10 Detik · Dua Kotak)',
                style: AppTypography.titleMedium,
              ),
              const SizedBox(height: 6),
              Text(
                'Ketuk KOTAK KIRI dan KOTAK KANAN secara bergantian secepat dan sestabil mungkin selama 10 detik '
                'menggunakan jari telunjuk dan jari tengah tangan yang diuji.',
                style: AppTypography.bodySmall,
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  ChoiceChip(
                    label: Text(_tapRight == null ? 'Tangan Kanan' : 'Kanan ✓'),
                    selected: _tapHand == 'right',
                    onSelected: _tapRunning
                        ? null
                        : (_) => setState(() => _tapHand = 'right'),
                  ),
                  const SizedBox(width: 8),
                  ChoiceChip(
                    label: Text(_tapLeft == null ? 'Tangan Kiri' : 'Kiri ✓'),
                    selected: _tapHand == 'left',
                    onSelected: _tapRunning
                        ? null
                        : (_) => setState(() => _tapHand = 'left'),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              if (!_tapRunning)
                FilledButton.icon(
                  onPressed: _startTapping,
                  icon: const Icon(Icons.touch_app_rounded),
                  label: Text(
                    'Mulai Ketuk Jari 10 Detik (${_tapHand == "right" ? "Kanan" : "Kiri"})',
                  ),
                )
              else ...[
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Sisa: $_tapRemainingSec detik',
                      style: AppTypography.titleMedium.copyWith(
                        color: AppColors.rose600,
                      ),
                    ),
                    Text(
                      'Total: ${_tapTimestamps.length} ketukan',
                      style: AppTypography.titleMedium,
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: SizedBox(
                        height: 200,
                        child: FilledButton(
                          style: FilledButton.styleFrom(
                            backgroundColor: _expectedPad == 0
                                ? AppColors.sky600
                                : AppColors.navy800,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(18),
                            ),
                          ),
                          onPressed: () => _recordTap(0),
                          child: const Text(
                            'KOTAK KIRI',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: SizedBox(
                        height: 200,
                        child: FilledButton(
                          style: FilledButton.styleFrom(
                            backgroundColor: _expectedPad == 1
                                ? AppColors.teal700
                                : AppColors.navy800,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(18),
                            ),
                          ),
                          onPressed: () => _recordTap(1),
                          child: const Text(
                            'KOTAK KANAN',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
        if (activeSummary != null) ...[
          const SizedBox(height: 14),
          TappingResultView(
            activeSummary: activeSummary,
            asym: asym,
            lastInstrumentId: _lastInstrumentId,
            lastMeasurementId: _lastMeasurementId,
            saveError: _saveError,
            saving: _saving,
            tapHand: _tapHand,
            onRetrySave: _retrySaveLastResult,
            onRetake: _startTapping,
            appState: widget.appState,
          ),
        ],
      ],
    );
  }

  Widget _buildRombergSection() {
    final isBusy = _rombergPhase >= 1 && _rombergPhase <= 4;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        FrostedGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Tes Keseimbangan Berdiri Diam',
                style: AppTypography.titleMedium,
              ),
              const SizedBox(height: 6),
              Text(
                'Pegang ponsel rata menempel di dada. Berdiri diam dengan kaki rapat selama 15 detik '
                'mata terbuka, lalu 15 detik mata tertutup. Ada bunyi & getar yang menandai mulai dan selesai.',
                style: AppTypography.bodySmall,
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
                  'Demi keamanan: berdiri dekat dinding atau meja yang kokoh. Hentikan segera bila pusing atau limbung.',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.navy800,
                  ),
                ),
              ),
              const SizedBox(height: 14),
              if (isBusy)
                Container(
                  padding: const EdgeInsets.symmetric(
                    vertical: 22,
                    horizontal: 16,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.navy800,
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: Column(
                    children: [
                      Text(
                        _rombergPhase == 1 || _rombergPhase == 3
                            ? 'BERSIAP (${_rombergPhase == 1 ? "MATA TERBUKA" : "MATA TERTUTUP"})'
                            : (_rombergPhase == 2
                                  ? 'MATA TERBUKA · DIAM STABIL'
                                  : 'MATA TERTUTUP · DIAM STABIL'),
                        style: AppTypography.caption.copyWith(
                          color: Colors.white70,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        _rombergPhase == 1 || _rombergPhase == 3
                            ? '$_rombergCountdown'
                            : '$_rombergSecLeft dtk',
                        style: const TextStyle(
                          fontSize: 44,
                          fontWeight: FontWeight.w900,
                          color: Colors.white,
                        ),
                      ),
                      const SizedBox(height: 10),
                      OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: const BorderSide(color: Colors.white54),
                        ),
                        onPressed: _cancelRomberg,
                        icon: const Icon(Icons.close_rounded, size: 18),
                        label: const Text('Batalkan'),
                      ),
                    ],
                  ),
                )
              else
                Row(
                  children: [
                    Expanded(
                      child: FilledButton.icon(
                        onPressed: () => _startRombergPhase(eyesClosed: false),
                        icon: const Icon(Icons.visibility_rounded, size: 18),
                        label: Text(
                          _openPosture == null
                              ? '1. Mata Terbuka (15 Detik)'
                              : '1. Terbuka ✓',
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: FilledButton.tonalIcon(
                        onPressed: _openPosture != null
                            ? () => _startRombergPhase(eyesClosed: true)
                            : null,
                        icon: const Icon(
                          Icons.visibility_off_rounded,
                          size: 18,
                        ),
                        label: const Text('2. Mata Tertutup (15 Detik)'),
                      ),
                    ),
                  ],
                ),
            ],
          ),
        ),
        if (_rombergPhase == 5 &&
            _openPosture != null &&
            _closedPosture != null) ...[
          const SizedBox(height: 14),
          ScreeningResultCard(
            title: 'Hasil Tes Keseimbangan',
            status: (_rombergRatio ?? 1.0) <= 1.8
                ? IndicativeStatus.normal
                : IndicativeStatus.monitor,
            reliability:
                (_openSamples.length >= 150 && _closedSamples.length >= 150)
                ? ReliabilityGrade.high
                : ReliabilityGrade.medium,
            reliabilityNote:
                'Mata terbuka: ${_openSamples.length} sampel · tertutup: ${_closedSamples.length} sampel',
            metrics: [
              ScreeningMetricTile(
                label: 'Rasio Goyangan',
                value: '${(_rombergRatio ?? 1.0).toStringAsFixed(2)}×',
                sublabel: 'Tertutup / Terbuka',
              ),
              ScreeningMetricTile(
                label: 'Area Goyangan (Mata Tertutup)',
                value: '${_closedPosture!.swayArea95}',
                sublabel: 'vs ${_openPosture!.swayArea95} terbuka',
              ),
              ScreeningMetricTile(
                label: 'ML / AP RMS',
                value: '${_closedPosture!.mlRms} / ${_closedPosture!.apRms}',
                sublabel: 'Panjang Lintasan ${_closedPosture!.swayPathLength}',
              ),
              if (_closedPosture!.gyroRms != null)
                ScreeningMetricTile(
                  label: 'Rata-rata Gerak Putar',
                  value: '${_closedPosture!.gyroRms!.toStringAsFixed(2)} rad/s',
                  sublabel: 'Mata tertutup',
                ),
            ],
            chart: StatokinesigramPlot(
              eyesOpenPoints: _openSamples
                  .map((s) => Offset(s.ml, s.ap))
                  .toList(),
              eyesClosedPoints: _closedSamples
                  .map((s) => Offset(s.ml, s.ap))
                  .toList(),
            ),
            interpretation:
                'Rasio goyangan tubuh ${(_rombergRatio ?? 1.0).toStringAsFixed(2)}× dengan luas area goyangan '
                '${_closedPosture!.swayArea95} saat mata tertutup. Ini perkiraan awal, bukan diagnosis.',
            whenToSeeDoctor: 'Segera periksakan ke dokter THT atau saraf bila sering terasa berputar (vertigo), hilang keseimbangan saat gelap, atau pernah terjatuh.',
            shareableSummary:
                'BantuSehat · Tes Keseimbangan: Rasio ${(_rombergRatio ?? 1.0).toStringAsFixed(2)}×, Area ${_closedPosture!.swayArea95}',
            saving: _saving,
            saveError: _saveError,
            onRetrySave: _retrySaveLastResult,
            onConsultAi: () => _consultAi(
              tab: 'balance_romberg',
              journeyLabel:
                  'Tes Keseimbangan: rasio ${(_rombergRatio ?? 1.0).toStringAsFixed(2)}× (Area goyangan ${_closedPosture!.swayArea95})',
              prompt:
                  'Ringkasan tes keseimbangan: rasio ${(_rombergRatio ?? 1.0).toStringAsFixed(2)}×, '
                  'area goyangan ${_closedPosture!.swayArea95} (mata tertutup vs ${_openPosture!.swayArea95} terbuka), '
                  'ML/AP RMS ${_closedPosture!.mlRms}/${_closedPosture!.apRms}. '
                  'Mohon jelaskan arti hasil perkiraan awal ini dan langkah selanjutnya.',
            ),
            onRetake: () => setState(() {
              _rombergPhase = 0;
              _openPosture = null;
              _closedPosture = null;
            }),
          ),
        ],
      ],
    );
  }

  String _formatHistorySummary(HealthMeasurementEntity item) {
    final r = item.result;
    final hand = r['hand_side'] == 'right'
        ? 'Kanan'
        : (r['hand_side'] == 'left' ? 'Kiri' : null);
    switch (item.instrumentId) {
      case 'spiral_drawing':
        return 'Gambar Spiral${hand != null ? ' ($hand)' : ''} · Simpangan ${r['mean_radial_error_px'] ?? '-'} px, Getaran ${r['dominant_tremor_hz'] ?? '-'} Hz';
      case 'finger_tapping':
        return 'Ketuk Jari${hand != null ? ' ($hand)' : ''} · ${r['total_taps'] ?? '-'} ketukan (${r['frequency_hz'] ?? '-'} Hz)';
      case 'balance_romberg':
        return 'Tes Keseimbangan · Rasio ${r['romberg_ratio'] ?? '-'}× (Area goyangan ${r['eyes_closed_area95'] ?? '-'})';
      default:
        return '${item.instrumentId} · ${hand ?? 'postur'}';
    }
  }

  Widget _buildHistoryCard() {
    return FrostedGlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Riwayat Tes Gerak & Keseimbangan',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 8),
          if (_history.isEmpty)
            Text(
              'Belum ada riwayat tes gerak tersimpan.',
              style: AppTypography.caption,
            )
          else
            for (final item in _history.take(6))
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  _formatHistorySummary(item),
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
