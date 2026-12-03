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
import '../../domain/services/motor_assessment_service.dart';
import '../state/healty_app_state.dart';
import '../widgets/screening_charts.dart';
import '../widgets/screening_flow_shell.dart';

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

  static const _methodology = MethodologyReference(
    title: 'Suite Motorik & Keseimbangan (Spiral FFT · Dual-Pad Tapping · Romberg 2D)',
    protocolSummary:
        'Spiral Archimedes memakai proyeksi putaran terdekat (bebas bias arah/sudut awal) + resampling 40 Hz '
        'Hann-windowed DFT (3–12 Hz) per tangan. Finger Tapping memakai 2 pad bergantian 10 detik untuk '
        'mengukur laju ketukan, regresi kelelahan 5-bin, dan jeda hesitasi. Modified Romberg merekam '
        'akselerometer & giroskop 15 dtk mata terbuka + 15 dtk mata tertutup dengan panduan audio/haptik.',
    metricNotes:
        'Mean/RMS error radial spiral & puncak Hz tremor kinetik; frekuensi ketukan, CV ITI, slope kelelahan, '
        'dan asimetri kanan/kiri; serta rasio Romberg, sway path length, dan luas elips kepercayaan 95%.',
    citations: [
      'Pullman SL (1998). Spiral analysis: a new technique for measuring tremor with a digitizing tablet.',
      'Goetz CG, et al. (2008). MDS-UPDRS Finger Tapping (amplitude/speed decrement & hesitations).',
      'Prieto TE, et al. (1996). Measures of postural steadiness (95% confidence ellipse & sway path).',
    ],
    limitations: 'Bersifat pemantauan motorik indikatif non-diagnostik. Bukan pengganti pemeriksaan neurologis formal.',
  );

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
  String _spiralHand = 'right';
  bool _isDrawingSpiral = false;
  final List<SpiralPoint> _spiralPoints = [];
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
      widget.appState.attachScanToJourney(tab: instrumentId, label: journeyLabel);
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
    widget.appState.prepareChatDraft(prompt);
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
      _isDrawingSpiral = false;
      if (_rombergPhase >= 1 && _rombergPhase <= 4) {
        _rombergPhase = 0;
      }
    });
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
        _saveError =
            'Tarikan spiral terlalu cepat (< 0,5 detik). Gambarlah lebih perlahan agar tremor dapat dianalisis.';
      });
      return;
    }
    final capturedCount = _spiralPoints.length;
    setState(() {
      if (_spiralHand == 'right') {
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
    await _saveMotorMeasurement(
      instrumentId: 'spiral_drawing',
      sourceType: 'touch_spiral',
      journeyLabel:
          'Spiral ($_spiralHand): error ${summary.meanRadialErrorPx} px, tremor ${summary.dominantTremorHz} Hz',
      result: {
        'hand_side': _spiralHand,
        'mean_radial_error_px': summary.meanRadialErrorPx,
        'rms_radial_error_px': summary.rmsRadialErrorPx,
        'max_radial_error_px': summary.maxRadialErrorPx,
        'duration_ms': summary.durationMs,
        'mean_speed_px_s': summary.meanSpeedPxPerSec,
        'speed_cv_pct': summary.speedCvPct,
        'dominant_tremor_hz': summary.dominantTremorHz,
        'tremor_band_ratio': summary.tremorBandRatio,
        'asymmetry_pct': ?asym,
      },
      metadata: {
        'hand_side': _spiralHand,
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
          'Finger Tapping ($_tapHand): ${summary.totalTaps} ketukan (${summary.frequencyHz} Hz), CV ${summary.itiCvPct}%',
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
          'Modified Romberg 2D: rasio ${ratio.toStringAsFixed(2)}× (Area 95% ${closedSummary.swayArea95})',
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
        final current = _spiralHand == 'right' ? _spiralRight : _spiralLeft;
        if (current != null) return ScreeningStage.result;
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
      appBar: AppBar(title: const Text('Skrining Motorik & Keseimbangan')),
      body: ListView(
        physics: _isDrawingSpiral
            ? const NeverScrollableScrollPhysics()
            : null,
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 28),
        children: [
          ScreeningStageStepper(
            current: _stage,
            methodology: _methodology,
            includePractice: false,
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ChoiceChip(
                label: const Text('Spiral Archimedes'),
                selected: _tab == _MotorTab.spiral,
                onSelected: (_) => _switchTab(_MotorTab.spiral),
              ),
              ChoiceChip(
                label: const Text('Finger Tapping'),
                selected: _tab == _MotorTab.tapping,
                onSelected: (_) => _switchTab(_MotorTab.tapping),
              ),
              ChoiceChip(
                label: const Text('Keseimbangan (Romberg)'),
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

  Widget _buildSpiralSection() {
    final activeSummary = _spiralHand == 'right' ? _spiralRight : _spiralLeft;
    final asym = (_spiralRight != null && _spiralLeft != null)
        ? computeAsymmetryPct(
            _spiralRight!.meanRadialErrorPx,
            _spiralLeft!.meanRadialErrorPx,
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
                'Gambar Spiral Archimedes (v2 · Analisis FFT)',
                style: AppTypography.titleMedium,
              ),
              const SizedBox(height: 6),
              Text(
                'Ikuti garis spiral dari pusat ke luar dalam satu tarikan halus. '
                'Warna garis menunjukkan simpangan lokal (hijau <6px, kuning 6–14px, merah >14px).',
                style: AppTypography.bodySmall,
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  ChoiceChip(
                    label: Text(
                      _spiralRight == null ? 'Tangan Kanan' : 'Kanan ✓',
                    ),
                    selected: _spiralHand == 'right',
                    onSelected: (_) => setState(() {
                      _spiralHand = 'right';
                      _spiralPoints.clear();
                    }),
                  ),
                  const SizedBox(width: 8),
                  ChoiceChip(
                    label: Text(_spiralLeft == null ? 'Tangan Kiri' : 'Kiri ✓'),
                    selected: _spiralHand == 'left',
                    onSelected: (_) => setState(() {
                      _spiralHand = 'left';
                      _spiralPoints.clear();
                    }),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Center(
                child: GestureDetector(
                  onPanStart: (d) {
                    final now = DateTime.now().millisecondsSinceEpoch;
                    setState(() {
                      _isDrawingSpiral = true;
                      _spiralPoints
                        ..clear()
                        ..add(
                          SpiralPoint(
                            x: d.localPosition.dx,
                            y: d.localPosition.dy,
                            timestampMs: now,
                          ),
                        );
                    });
                  },
                  onPanUpdate: (d) {
                    final now = DateTime.now().millisecondsSinceEpoch;
                    setState(() {
                      _spiralPoints.add(
                        SpiralPoint(
                          x: d.localPosition.dx,
                          y: d.localPosition.dy,
                          timestampMs: now,
                        ),
                      );
                    });
                  },
                  onPanEnd: (_) => setState(() => _isDrawingSpiral = false),
                  onPanCancel: () => setState(() => _isDrawingSpiral = false),
                  child: Container(
                    width: _spiralCanvasSize,
                    height: _spiralCanvasSize,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(color: AppColors.sky300, width: 1.5),
                    ),
                    child: CustomPaint(
                      painter: _SpiralTracePainter(
                        points: _spiralPoints,
                        pointErrorsPx: activeSummary?.pointErrorsPx ?? const [],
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
            ],
          ),
        ),
        if (activeSummary != null) ...[
          const SizedBox(height: 14),
          ScreeningResultCard(
            title:
                'Hasil Spiral Archimedes (${_spiralHand == "right" ? "Tangan Kanan" : "Tangan Kiri"})',
            status: activeSummary.meanRadialErrorPx <= 12
                ? IndicativeStatus.normal
                : IndicativeStatus.monitor,
            reliability:
                (_spiralHand == 'right'
                        ? _spiralRightPointCount
                        : _spiralLeftPointCount) >=
                    40
                ? ReliabilityGrade.high
                : ReliabilityGrade.medium,
            reliabilityNote:
                'Proyeksi putaran terdekat + Hann DFT (3–12 Hz)',
            metrics: [
              ScreeningMetricTile(
                label: 'Error Radial',
                value: '${activeSummary.meanRadialErrorPx} px',
                sublabel: 'RMS ${activeSummary.rmsRadialErrorPx} px',
              ),
              ScreeningMetricTile(
                label: 'Tremor Dominan',
                value: activeSummary.dominantTremorHz > 0
                    ? '${activeSummary.dominantTremorHz} Hz'
                    : '—',
                sublabel:
                    'Pita 3–12 Hz: ${(activeSummary.tremorBandRatio * 100).round()}%',
              ),
              ScreeningMetricTile(
                label: 'CV Kecepatan',
                value: '${activeSummary.speedCvPct}%',
                sublabel: '${activeSummary.meanSpeedPxPerSec} px/dtk',
              ),
              if (asym != null)
                ScreeningMetricTile(
                  label: 'Asimetri Ka/Ki',
                  value: '$asym%',
                  accentColor: asym > 25
                      ? AppColors.triageYellow
                      : AppColors.triageGreen,
                ),
            ],
            interpretation:
                'Simpangan radial rerata ${activeSummary.meanRadialErrorPx} px (RMS ${activeSummary.rmsRadialErrorPx} px) '
                'dengan puncak osilasi ${activeSummary.dominantTremorHz} Hz (pita tremor ${(activeSummary.tremorBandRatio * 100).round()}%). '
                'Hasil bersifat indikatif non-diagnostik.',
            whenToSeeDoctor: 'Konsultasikan ke dokter saraf bila tangan sering bergetar saat memegang cangkir, menulis, atau perbedaan antara tangan kanan & kiri terasa makin jelas.',
            shareableSummary:
                'BantuSehat · Spiral Archimedes ($_spiralHand): Error ${activeSummary.meanRadialErrorPx} px, Tremor ${activeSummary.dominantTremorHz} Hz',
            saving: _saving,
            saveError: _saveError,
            onRetrySave: _retrySaveLastResult,
            onConsultAi: () => _consultAi(
              tab: 'spiral_drawing',
              journeyLabel:
                  'Spiral ($_spiralHand): error ${activeSummary.meanRadialErrorPx} px, tremor ${activeSummary.dominantTremorHz} Hz',
              prompt:
                  'Ringkasan skrining Spiral Archimedes ($_spiralHand): simpangan radial ${activeSummary.meanRadialErrorPx} px '
                  '(RMS ${activeSummary.rmsRadialErrorPx} px), tremor dominan ${activeSummary.dominantTremorHz} Hz '
                  '(pita 3–12 Hz ${(activeSummary.tremorBandRatio * 100).round()}%). '
                  'Mohon jelaskan arti temuan indikatif ini dan kapan perlu evaluasi dokter saraf.',
            ),
            onRetake: () => setState(() => _spiralPoints.clear()),
          ),
        ],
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
                'Finger Tapping Test (10 Detik · Dual-Pad)',
                style: AppTypography.titleMedium,
              ),
              const SizedBox(height: 6),
              Text(
                'Ketuk PAD KIRI dan PAD KANAN secara bergantian secepat dan stabil mungkin selama 10 detik '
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
                    'Mulai Tapping 10 Detik (${_tapHand == "right" ? "Kanan" : "Kiri"})',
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
                        height: 132,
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
                            'PAD KIRI',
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
                        height: 132,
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
                            'PAD KANAN',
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
          ScreeningResultCard(
            title:
                'Hasil Finger Tapping (${_tapHand == "right" ? "Tangan Kanan" : "Tangan Kiri"})',
            status:
                activeSummary.fatigueRatio <= 1.25 &&
                    activeSummary.hesitationCount <= 1
                ? IndicativeStatus.normal
                : IndicativeStatus.monitor,
            reliability: activeSummary.totalTaps >= 12
                ? ReliabilityGrade.high
                : ReliabilityGrade.medium,
            reliabilityNote:
                '5-bin tempo 2 detik · deteksi hesitasi & penurunan kecepatan',
            metrics: [
              ScreeningMetricTile(
                label: 'Total & Laju',
                value: '${activeSummary.totalTaps} tap',
                sublabel: '${activeSummary.frequencyHz} Hz',
              ),
              ScreeningMetricTile(
                label: 'Variabilitas ITI',
                value: '${activeSummary.itiCvPct}%',
                sublabel: 'Rerata ${activeSummary.meanItiMs} ms',
              ),
              ScreeningMetricTile(
                label: 'Rasio Kelelahan',
                value: '${activeSummary.fatigueRatio}×',
                sublabel:
                    'Slope ${activeSummary.fatigueSlopePerBin} · ${activeSummary.hesitationCount} hesitasi',
              ),
              if (asym != null)
                ScreeningMetricTile(
                  label: 'Asimetri Ka/Ki',
                  value: '$asym%',
                  accentColor: asym > 20
                      ? AppColors.triageYellow
                      : AppColors.triageGreen,
                ),
            ],
            chart: BarComparisonChart(
              title: 'Distribusi Tempo Ketukan per 2 Detik (Kurva Kelelahan)',
              items: [
                for (var i = 0; i < 5; i++)
                  BarChartItem(
                    label: '${i * 2}–${(i + 1) * 2} detik',
                    value:
                        (activeSummary.binCounts5.length > i
                                ? activeSummary.binCounts5[i]
                                : 0)
                            .toDouble(),
                    maxValue: math
                        .max(
                          10,
                          activeSummary.binCounts5.isEmpty
                              ? 10
                              : activeSummary.binCounts5.reduce(math.max),
                        )
                        .toDouble(),
                    valueText:
                        '${activeSummary.binCounts5.length > i ? activeSummary.binCounts5[i] : 0} tap',
                    color: i < 2
                        ? AppColors.sky600
                        : (i < 4 ? AppColors.teal700 : AppColors.navy700),
                  ),
              ],
            ),
            interpretation:
                'Mencapai ${activeSummary.totalTaps} ketukan dalam 10 detik (${activeSummary.frequencyHz} Hz), '
                'rasio kelelahan ${activeSummary.fatigueRatio}×, dan ${activeSummary.hesitationCount} jeda hesitasi.',
            whenToSeeDoctor: 'Konsultasikan ke dokter saraf jika gerakan jari terasa melambat progresif (bradikinesia), kaku, atau jauh berbeda antara sisi kiri & kanan.',
            shareableSummary:
                'BantuSehat · Finger Tapping ($_tapHand): ${activeSummary.totalTaps} tap (${activeSummary.frequencyHz} Hz), CV ${activeSummary.itiCvPct}%',
            saving: _saving,
            saveError: _saveError,
            onRetrySave: _retrySaveLastResult,
            onConsultAi: () => _consultAi(
              tab: 'finger_tapping',
              journeyLabel:
                  'Finger Tapping ($_tapHand): ${activeSummary.totalTaps} ketukan (${activeSummary.frequencyHz} Hz), CV ${activeSummary.itiCvPct}%',
              prompt:
                  'Ringkasan tes Finger Tapping ($_tapHand): ${activeSummary.totalTaps} ketukan dalam 10 detik '
                  '(${activeSummary.frequencyHz} Hz), rasio kelelahan ${activeSummary.fatigueRatio}×, ${activeSummary.hesitationCount} jeda hesitasi. '
                  'Mohon jelaskan hasil indikatif ini dan langkah tindak lanjutnya.',
            ),
            onRetake: _startTapping,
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
                'Keseimbangan Statis (Modified Romberg · Posturografi 2D)',
                style: AppTypography.titleMedium,
              ),
              const SizedBox(height: 6),
              Text(
                'Pegang ponsel rata menempel di dada. Berdiri stabil dengan kaki rapat selama 15 detik '
                'mata terbuka, lalu 15 detik mata tertutup. Aba-aba audio & getar akan menandai mulai dan selesai.',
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
                  'Keamanan jatuh: berdiri dekat dinding atau meja kokoh. Hentikan segera bila pusing atau limbung.',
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
                              ? '1. Mata Terbuka (15s)'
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
                        label: const Text('2. Mata Tertutup (15s)'),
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
            title: 'Hasil Posturografi 2D Modified Romberg',
            status: (_rombergRatio ?? 1.0) <= 1.8
                ? IndicativeStatus.normal
                : IndicativeStatus.monitor,
            reliability:
                (_openSamples.length >= 150 && _closedSamples.length >= 150)
                ? ReliabilityGrade.high
                : ReliabilityGrade.medium,
            reliabilityNote:
                'Sampel terbuka: ${_openSamples.length} · tertutup: ${_closedSamples.length}',
            metrics: [
              ScreeningMetricTile(
                label: 'Rasio Romberg',
                value: '${(_rombergRatio ?? 1.0).toStringAsFixed(2)}×',
                sublabel: 'Tertutup / Terbuka',
              ),
              ScreeningMetricTile(
                label: 'Elips 95% (Tutup)',
                value: '${_closedPosture!.swayArea95}',
                sublabel: 'vs ${_openPosture!.swayArea95} terbuka',
              ),
              ScreeningMetricTile(
                label: 'ML / AP RMS',
                value: '${_closedPosture!.mlRms} / ${_closedPosture!.apRms}',
                sublabel: 'Path ${_closedPosture!.swayPathLength}',
              ),
              if (_closedPosture!.gyroRms != null)
                ScreeningMetricTile(
                  label: 'Gyro RMS',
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
                'Rasio goyangan Romberg ${(_rombergRatio ?? 1.0).toStringAsFixed(2)}× dengan luas elips 95% '
                '${_closedPosture!.swayArea95} saat mata tertutup. Hasil bersifat eksploratif non-diagnostik.',
            whenToSeeDoctor: 'Segera evaluasi ke dokter THT/saraf bila sering terasa berputar (vertigo), hilang keseimbangan saat gelap, atau pernah terjatuh.',
            shareableSummary:
                'BantuSehat · Romberg 2D: Rasio ${(_rombergRatio ?? 1.0).toStringAsFixed(2)}×, Area 95% ${_closedPosture!.swayArea95}',
            saving: _saving,
            saveError: _saveError,
            onRetrySave: _retrySaveLastResult,
            onConsultAi: () => _consultAi(
              tab: 'balance_romberg',
              journeyLabel:
                  'Modified Romberg 2D: rasio ${(_rombergRatio ?? 1.0).toStringAsFixed(2)}× (Area 95% ${_closedPosture!.swayArea95})',
              prompt:
                  'Ringkasan tes keseimbangan Modified Romberg 2D: rasio ${(_rombergRatio ?? 1.0).toStringAsFixed(2)}×, '
                  'elips 95% ${_closedPosture!.swayArea95} (mata tertutup vs ${_openPosture!.swayArea95} terbuka), '
                  'ML/AP RMS ${_closedPosture!.mlRms}/${_closedPosture!.apRms}. '
                  'Mohon jelaskan arti temuan indikatif ini dan langkah tindak lanjutnya.',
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
        return 'Spiral${hand != null ? ' ($hand)' : ''} · Error ${r['mean_radial_error_px'] ?? '-'} px, Tremor ${r['dominant_tremor_hz'] ?? '-'} Hz';
      case 'finger_tapping':
        return 'Finger Tapping${hand != null ? ' ($hand)' : ''} · ${r['total_taps'] ?? '-'} tap (${r['frequency_hz'] ?? '-'} Hz)';
      case 'balance_romberg':
        return 'Romberg 2D · Rasio ${r['romberg_ratio'] ?? '-'}× (Area 95% ${r['eyes_closed_area95'] ?? '-'})';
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
            'Riwayat Skrining Motorik & Keseimbangan',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 8),
          if (_history.isEmpty)
            Text(
              'Belum ada riwayat skrining motorik tersimpan.',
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

class _SpiralTracePainter extends CustomPainter {
  final List<SpiralPoint> points;
  final List<double> pointErrorsPx;

  const _SpiralTracePainter({
    required this.points,
    required this.pointErrorsPx,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final cx = size.width / 2;
    final cy = size.height / 2;

    // Guide Archimedes spiral (3 full turns: r = 8 + 6 * theta)
    final guidePaint = Paint()
      ..color = AppColors.sky300
      ..strokeWidth = 2.0
      ..style = PaintingStyle.stroke;
    final guide = Path();
    for (var i = 0; i <= 220; i++) {
      final theta = i * (6 * math.pi / 220);
      final r = 8.0 + 6.0 * theta;
      final x = cx + r * math.cos(theta);
      final y = cy + r * math.sin(theta);
      if (i == 0) {
        guide.moveTo(x, y);
      } else {
        guide.lineTo(x, y);
      }
    }
    canvas.drawPath(guide, guidePaint);
    canvas.drawCircle(Offset(cx, cy), 4, Paint()..color = AppColors.sky600);

    if (points.length < 2) return;
    for (var i = 1; i < points.length; i++) {
      final err = i < pointErrorsPx.length
          ? pointErrorsPx[i]
          : _instantErr(points[i], cx, cy);
      final segColor = err <= 6.0
          ? AppColors.triageGreen
          : (err <= 14.0 ? AppColors.amber600 : AppColors.rose600);
      canvas.drawLine(
        Offset(points[i - 1].x, points[i - 1].y),
        Offset(points[i].x, points[i].y),
        Paint()
          ..color = segColor
          ..strokeWidth = 3.2
          ..strokeCap = StrokeCap.round,
      );
    }
  }

  double _instantErr(SpiralPoint p, double cx, double cy) {
    final dx = p.x - cx;
    final dy = p.y - cy;
    final rActual = math.sqrt(dx * dx + dy * dy);
    var anglePos = math.atan2(dy, dx);
    if (anglePos < 0) anglePos += 2 * math.pi;
    var best = double.infinity;
    for (var k = 0; k <= 2; k++) {
      final rIdeal = 8.0 + 6.0 * (anglePos + 2 * math.pi * k);
      final d = (rActual - rIdeal).abs();
      if (d < best) best = d;
    }
    return best;
  }

  @override
  bool shouldRepaint(covariant _SpiralTracePainter oldDelegate) => true;
}
