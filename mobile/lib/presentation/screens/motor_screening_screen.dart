import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:sensors_plus/sensors_plus.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/motor_assessment_service.dart';
import '../state/healty_app_state.dart';

enum MotorSubTest { spiral, tapping, romberg }

class MotorScreeningScreen extends StatefulWidget {
  final HealtyAppState appState;

  const MotorScreeningScreen({super.key, required this.appState});

  @override
  State<MotorScreeningScreen> createState() => _MotorScreeningScreenState();
}

class _MotorScreeningScreenState extends State<MotorScreeningScreen> {
  MotorSubTest _activeTest = MotorSubTest.spiral;
  bool _saving = false;
  String? _saveStatus;
  String? _saveError;
  final Random _rng = Random();

  // ── Spiral Drawing state ──────────────────────────────────────────────────
  final List<SpiralPoint> _spiralPoints = [];
  SpiralSummary? _spiralSummary;
  static const double _canvasSize = 260.0;

  // ── Finger Tapping state ──────────────────────────────────────────────────
  int _tapHand = 0; // 0 right, 1 left
  bool _tapRunning = false;
  int _tapRemainingSec = 10;
  final List<int> _rightTapMs = [];
  final List<int> _leftTapMs = [];
  Timer? _tapTimer;
  TappingSummary? _rightTapSummary;
  TappingSummary? _leftTapSummary;

  // ── Balance Romberg state ─────────────────────────────────────────────────
  int _rombergPhase = 0; // 0 idle, 1 eyes open, 2 eyes closed, 3 done
  int _rombergRemainingSec = 5;
  final List<double> _openMags = [];
  final List<double> _closedMags = [];
  StreamSubscription<AccelerometerEvent>? _accelSub;
  Timer? _rombergTimer;
  double? _eyesOpenRms;
  double? _eyesClosedRms;

  @override
  void dispose() {
    _tapTimer?.cancel();
    _rombergTimer?.cancel();
    _accelSub?.cancel();
    super.dispose();
  }

  String _createId() =>
      'm_${DateTime.now().microsecondsSinceEpoch}_${_rng.nextInt(9999)}';

  Future<void> _saveMeasurement({
    required String instrumentId,
    required String sourceType,
    required Map<String, dynamic> result,
    required String journeyLabel,
  }) async {
    setState(() {
      _saving = true;
      _saveStatus = null;
      _saveError = null;
    });
    widget.appState.attachScanToJourney(
      tab: instrumentId,
      label: journeyLabel,
    );
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: _createId(),
          instrumentId: instrumentId,
          sourceType: sourceType,
          measuredAt: DateTime.now(),
          qualityStatus: 'indicative',
          result: result,
          metadata: const {
            'platform': 'android',
            'protocol_note':
                'Pemeriksaan motorik & keseimbangan bersifat indikatif non-diagnostik.',
          },
        ),
      );
      if (!mounted) return;
      setState(() {
        _saveStatus = 'Hasil $journeyLabel tersimpan.';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saveError = e.toString();
      });
    } finally {
      if (mounted) {
        setState(() {
          _saving = false;
        });
      }
    }
  }

  // ── Finger Tapping handlers ───────────────────────────────────────────────
  void _startTapping(int hand) {
    _tapTimer?.cancel();
    setState(() {
      _tapHand = hand;
      _tapRunning = true;
      _tapRemainingSec = 10;
      if (hand == 0) {
        _rightTapMs.clear();
        _rightTapSummary = null;
      } else {
        _leftTapMs.clear();
        _leftTapSummary = null;
      }
    });
    _tapTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      if (_tapRemainingSec <= 1) {
        t.cancel();
        setState(() {
          _tapRunning = false;
          _tapRemainingSec = 0;
          if (_tapHand == 0) {
            _rightTapSummary = analyzeFingerTapping(_rightTapMs);
          } else {
            _leftTapSummary = analyzeFingerTapping(_leftTapMs);
          }
        });
      } else {
        setState(() {
          _tapRemainingSec--;
        });
      }
    });
  }

  void _recordTap() {
    if (!_tapRunning) return;
    final now = DateTime.now().millisecondsSinceEpoch;
    setState(() {
      if (_tapHand == 0) {
        _rightTapMs.add(now);
      } else {
        _leftTapMs.add(now);
      }
    });
  }

  // ── Romberg Balance handlers ──────────────────────────────────────────────
  void _startRombergPhase(int phase) {
    _rombergTimer?.cancel();
    _accelSub?.cancel();
    setState(() {
      _rombergPhase = phase;
      _rombergRemainingSec = 5;
      if (phase == 1) {
        _openMags.clear();
        _eyesOpenRms = null;
        _eyesClosedRms = null;
      } else {
        _closedMags.clear();
      }
    });
    _accelSub = accelerometerEventStream().listen((event) {
      final mag = sqrt(event.x * event.x + event.y * event.y + event.z * event.z);
      if (phase == 1) {
        _openMags.add(mag);
      } else {
        _closedMags.add(mag);
      }
    });
    _rombergTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) {
        t.cancel();
        _accelSub?.cancel();
        return;
      }
      if (_rombergRemainingSec <= 1) {
        t.cancel();
        _accelSub?.cancel();
        setState(() {
          _rombergRemainingSec = 0;
          if (phase == 1) {
            _eyesOpenRms = computeAxisRms(_openMags);
            _rombergPhase = 0;
          } else {
            _eyesClosedRms = computeAxisRms(_closedMags);
            _rombergPhase = 3;
          }
        });
      } else {
        setState(() {
          _rombergRemainingSec--;
        });
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Skrining Motorik & Keseimbangan')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          FrostedGlassCard(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Suite Motorik Non-Diagnostik',
                      style: AppTypography.titleMedium),
                  const SizedBox(height: 6),
                  Text(
                    'Hasil bersifat indikatif untuk pemantauan koordinasi gerak, kecepatan ketukan jari, dan keseimbangan statis.',
                    style: AppTypography.bodySmall
                        .copyWith(color: AppColors.textMuted),
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      ChoiceChip(
                        label: const Text('Spiral Archimedes'),
                        selected: _activeTest == MotorSubTest.spiral,
                        onSelected: (_) =>
                            setState(() => _activeTest = MotorSubTest.spiral),
                      ),
                      ChoiceChip(
                        label: const Text('Finger Tapping'),
                        selected: _activeTest == MotorSubTest.tapping,
                        onSelected: (_) =>
                            setState(() => _activeTest = MotorSubTest.tapping),
                      ),
                      ChoiceChip(
                        label: const Text('Keseimbangan (Romberg)'),
                        selected: _activeTest == MotorSubTest.romberg,
                        onSelected: (_) =>
                            setState(() => _activeTest = MotorSubTest.romberg),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          if (_saveStatus != null) ...[
            const SizedBox(height: 12),
            Card(
              color: Colors.green.shade50,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Text(_saveStatus!,
                    style: TextStyle(color: Colors.green.shade900)),
              ),
            ),
          ],
          if (_saveError != null) ...[
            const SizedBox(height: 12),
            Card(
              color: Colors.red.shade50,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Text('Gagal menyimpan: $_saveError',
                    style: TextStyle(color: Colors.red.shade900)),
              ),
            ),
          ],
          const SizedBox(height: 16),
          switch (_activeTest) {
            MotorSubTest.spiral => _buildSpiralCard(),
            MotorSubTest.tapping => _buildTappingCard(),
            MotorSubTest.romberg => _buildRombergCard(),
          },
        ],
      ),
    );
  }

  Widget _buildSpiralCard() {
    return FrostedGlassCard(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Gambar Spiral Archimedes', style: AppTypography.titleMedium),
            const SizedBox(height: 6),
            Text(
              'Telusuri garis spiral dari titik tengah keluar tanpa mengangkat jari.',
              style: AppTypography.bodySmall,
            ),
            const SizedBox(height: 12),
            Center(
              child: GestureDetector(
                onPanStart: (details) {
                  setState(() {
                    _spiralPoints
                      ..clear()
                      ..add(SpiralPoint(
                        x: details.localPosition.dx,
                        y: details.localPosition.dy,
                        timestampMs: DateTime.now().millisecondsSinceEpoch,
                      ));
                    _spiralSummary = null;
                  });
                },
                onPanUpdate: (details) {
                  setState(() {
                    _spiralPoints.add(SpiralPoint(
                      x: details.localPosition.dx,
                      y: details.localPosition.dy,
                      timestampMs: DateTime.now().millisecondsSinceEpoch,
                    ));
                  });
                },
                onPanEnd: (_) {
                  setState(() {
                    _spiralSummary = analyzeArchimedesSpiral(
                      points: _spiralPoints,
                      centerX: _canvasSize / 2,
                      centerY: _canvasSize / 2,
                    );
                  });
                },
                child: Container(
                  width: _canvasSize,
                  height: _canvasSize,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Colors.grey.shade300),
                  ),
                  child: CustomPaint(
                    painter: _SpiralPainter(points: _spiralPoints),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            if (_spiralSummary != null)
              Text(
                'Error radial rata-rata: ${_spiralSummary!.meanRadialErrorPx} px · Durasi: ${_spiralSummary!.durationMs} ms',
                style: AppTypography.bodyMedium,
              ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => setState(() {
                      _spiralPoints.clear();
                      _spiralSummary = null;
                    }),
                    child: const Text('Hapus'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: FilledButton(
                    onPressed: _saving || _spiralSummary == null
                        ? null
                        : () => _saveMeasurement(
                              instrumentId: 'spiral_drawing',
                              sourceType: 'touch_spiral',
                              result: {
                                'mean_radial_error_px':
                                    _spiralSummary!.meanRadialErrorPx,
                                'max_radial_error_px':
                                    _spiralSummary!.maxRadialErrorPx,
                                'duration_ms': _spiralSummary!.durationMs,
                                'mean_speed_px_per_sec':
                                    _spiralSummary!.meanSpeedPxPerSec,
                              },
                              journeyLabel:
                                  'Spiral: error ${_spiralSummary!.meanRadialErrorPx} px',
                            ),
                    child: const Text('Simpan Spiral'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTappingCard() {
    final activeCount =
        _tapHand == 0 ? _rightTapMs.length : _leftTapMs.length;
    return FrostedGlassCard(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Finger Tapping Test (10 Detik)',
                style: AppTypography.titleMedium),
            const SizedBox(height: 6),
            Text(
              'Ketuk tombol besar secepat dan sekonsisten mungkin selama 10 detik untuk masing-masing tangan.',
              style: AppTypography.bodySmall,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                ChoiceChip(
                  label: const Text('Tangan Kanan'),
                  selected: _tapHand == 0,
                  onSelected: _tapRunning
                      ? null
                      : (_) => setState(() => _tapHand = 0),
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: const Text('Tangan Kiri'),
                  selected: _tapHand == 1,
                  onSelected: _tapRunning
                      ? null
                      : (_) => setState(() => _tapHand = 1),
                ),
              ],
            ),
            const SizedBox(height: 12),
            if (!_tapRunning)
              OutlinedButton(
                onPressed: () => _startTapping(_tapHand),
                child: Text(
                    'Mulai 10 Detik (${_tapHand == 0 ? "Kanan" : "Kiri"})'),
              )
            else
              SizedBox(
                height: 110,
                child: FilledButton(
                  onPressed: _recordTap,
                  child: Text(
                    'KETUK! ($activeCount) · ${_tapRemainingSec}s',
                    style: const TextStyle(fontSize: 20),
                  ),
                ),
              ),
            const SizedBox(height: 12),
            Text(
              'Kanan: ${_rightTapSummary?.totalTaps ?? _rightTapMs.length} ketukan · '
              'Kiri: ${_leftTapSummary?.totalTaps ?? _leftTapMs.length} ketukan',
              style: AppTypography.bodyMedium,
            ),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: _saving ||
                      _rightTapSummary == null ||
                      _leftTapSummary == null
                  ? null
                  : () => _saveMeasurement(
                        instrumentId: 'finger_tapping',
                        sourceType: 'touch_tapping',
                        result: {
                          'right_taps': _rightTapSummary!.totalTaps,
                          'left_taps': _leftTapSummary!.totalTaps,
                          'right_iti_cv_pct': _rightTapSummary!.itiCvPct,
                          'left_iti_cv_pct': _leftTapSummary!.itiCvPct,
                          'right_fatigue_ratio':
                              _rightTapSummary!.fatigueRatio,
                          'left_fatigue_ratio': _leftTapSummary!.fatigueRatio,
                        },
                        journeyLabel:
                            'Tapping: Ka ${_rightTapSummary!.totalTaps} / Ki ${_leftTapSummary!.totalTaps}',
                      ),
              child: const Text('Simpan Hasil Tapping'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRombergCard() {
    final ratio = (_eyesOpenRms != null && _eyesClosedRms != null)
        ? computeRombergSwayRatio(
            eyesOpenRms: _eyesOpenRms!, eyesClosedRms: _eyesClosedRms!)
        : null;
    return FrostedGlassCard(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Keseimbangan Statis (Modified Romberg)',
                style: AppTypography.titleMedium),
            const SizedBox(height: 6),
            Text(
              'Pegang ponsel di dada dengan kedua tangan. Berdiri tegak 5 detik mata terbuka, lalu 5 detik mata tertutup.',
              style: AppTypography.bodySmall,
            ),
            const SizedBox(height: 12),
            if (_rombergPhase == 1 || _rombergPhase == 2)
              Card(
                color: AppColors.sky100,
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Text(
                    'Mengukur ${_rombergPhase == 1 ? "Mata Terbuka" : "Mata Tertutup"}... ${_rombergRemainingSec}s',
                    style: AppTypography.titleMedium,
                    textAlign: TextAlign.center,
                  ),
                ),
              )
            else ...[
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => _startRombergPhase(1),
                      child: const Text('1. Mata Terbuka (5s)'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: OutlinedButton(
                      onPressed: _eyesOpenRms == null
                          ? null
                          : () => _startRombergPhase(2),
                      child: const Text('2. Mata Tertutup (5s)'),
                    ),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 12),
            if (_eyesOpenRms != null || _eyesClosedRms != null)
              Text(
                'RMS Terbuka: ${_eyesOpenRms ?? "-"} · RMS Tertutup: ${_eyesClosedRms ?? "-"}${ratio != null ? " · Rasio: $ratio" : ""}',
                style: AppTypography.bodyMedium,
              ),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: _saving || _eyesOpenRms == null || _eyesClosedRms == null
                  ? null
                  : () => _saveMeasurement(
                        instrumentId: 'balance_romberg',
                        sourceType: 'imu_balance',
                        result: {
                          'eyes_open_rms': _eyesOpenRms,
                          'eyes_closed_rms': _eyesClosedRms,
                          'sway_ratio': ratio,
                        },
                        journeyLabel: 'Romberg: rasio $ratio',
                      ),
              child: const Text('Simpan Hasil Keseimbangan'),
            ),
          ],
        ),
      ),
    );
  }
}

class _SpiralPainter extends CustomPainter {
  final List<SpiralPoint> points;

  _SpiralPainter({required this.points});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final guidePaint = Paint()
      ..color = Colors.grey.shade300
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.0;

    final guidePath = Path();
    for (var i = 0; i <= 120; i++) {
      final theta = i * 0.15;
      final r = 8.0 + 6.0 * theta;
      final pt = Offset(center.dx + r * cos(theta), center.dy + r * sin(theta));
      if (i == 0) {
        guidePath.moveTo(pt.dx, pt.dy);
      } else {
        guidePath.lineTo(pt.dx, pt.dy);
      }
    }
    canvas.drawPath(guidePath, guidePaint);

    if (points.length >= 2) {
      final userPaint = Paint()
        ..color = AppColors.navy700
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.0
        ..strokeCap = StrokeCap.round;
      final userPath = Path()..moveTo(points.first.x, points.first.y);
      for (var i = 1; i < points.length; i++) {
        userPath.lineTo(points[i].x, points[i].y);
      }
      canvas.drawPath(userPath, userPaint);
    }
  }

  @override
  bool shouldRepaint(covariant _SpiralPainter oldDelegate) => true;
}
