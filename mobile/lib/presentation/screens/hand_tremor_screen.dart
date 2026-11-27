import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:sensors_plus/sensors_plus.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/tremor_signal_processor.dart';
import '../state/healty_app_state.dart';

enum _CaptureState { idle, capturing, complete, rejected }

class HandTremorScreen extends StatefulWidget {
  final HealtyAppState appState;

  const HandTremorScreen({super.key, required this.appState});

  @override
  State<HandTremorScreen> createState() => _HandTremorScreenState();
}

class _HandTremorScreenState extends State<HandTremorScreen> {
  static const Duration _captureDuration = Duration(seconds: 15);
  _CaptureState _captureState = _CaptureState.idle;
  bool _consent = false;
  bool _saving = false;
  int _startMicros = 0;
  double _progress = 0;
  String? _message;
  String? _saveError;
  TremorAnalysis? _analysis;
  String? _measurementId;
  String _posture = 'istirahat';
  StreamSubscription<UserAccelerometerEvent>? _subscription;
  StreamSubscription<GyroscopeEvent>? _gyroSubscription;
  Timer? _timer;
  final List<TremorSample> _samples = [];
  final List<TremorSample> _gyroSamples = [];

  @override
  void dispose() {
    _timer?.cancel();
    _subscription?.cancel();
    _gyroSubscription?.cancel();
    super.dispose();
  }

  Future<void> _startCapture() async {
    if (!_consent || _captureState == _CaptureState.capturing) return;
    await _subscription?.cancel();
    await _gyroSubscription?.cancel();
    _timer?.cancel();
    _samples.clear();
    _gyroSamples.clear();
    _measurementId = null;
    setState(() {
      _captureState = _CaptureState.capturing;
      _analysis = null;
      _saveError = null;
      _progress = 0;
      _message = 'Mengambil data akselerometer & giroskop… tahan posisi dengan nyaman.';
    });
    _startMicros = DateTime.now().microsecondsSinceEpoch;
    _subscription = userAccelerometerEventStream(
      samplingPeriod: SensorInterval.gameInterval,
    ).listen(_onSensorEvent, onError: _onSensorError, cancelOnError: true);
    _gyroSubscription = gyroscopeEventStream(
      samplingPeriod: SensorInterval.gameInterval,
    ).listen(_onGyroEvent, onError: (_) {}, cancelOnError: false);
    _timer = Timer.periodic(const Duration(milliseconds: 100), (timer) {
      if (!mounted || _captureState != _CaptureState.capturing) {
        timer.cancel();
        return;
      }
      final elapsed = DateTime.now().microsecondsSinceEpoch - _startMicros;
      setState(
        () =>
            _progress = (elapsed / _captureDuration.inMicroseconds).clamp(0, 1),
      );
      if (elapsed >= _captureDuration.inMicroseconds) {
        timer.cancel();
        _finishCapture();
      }
    });
  }

  void _onSensorEvent(UserAccelerometerEvent event) {
    if (!mounted || _captureState != _CaptureState.capturing) return;
    final micros = event.timestamp.microsecondsSinceEpoch;
    if (_samples.isNotEmpty && micros <= _samples.last.timestampMicros) return;
    _samples.add(
      TremorSample(timestampMicros: micros, x: event.x, y: event.y, z: event.z),
    );
  }

  void _onGyroEvent(GyroscopeEvent event) {
    if (!mounted || _captureState != _CaptureState.capturing) return;
    final micros = event.timestamp.microsecondsSinceEpoch;
    if (_gyroSamples.isNotEmpty && micros <= _gyroSamples.last.timestampMicros) return;
    _gyroSamples.add(
      TremorSample(timestampMicros: micros, x: event.x, y: event.y, z: event.z),
    );
  }

  void _onSensorError(Object error) {
    _timer?.cancel();
    _subscription?.cancel();
    if (!mounted) return;
    setState(() {
      _captureState = _CaptureState.rejected;
      _message =
          'Sensor gerak tidak tersedia pada perangkat ini. Hasil tidak dibuat.';
    });
  }

  Future<void> _finishCapture() async {
    await _subscription?.cancel();
    await _gyroSubscription?.cancel();
    if (!mounted) return;
    final analysis = TremorSignalProcessor.analyze(
      _samples,
      gyroSamples: _gyroSamples,
    );
    setState(() {
      _analysis = analysis;
      _captureState = analysis.valid
          ? _CaptureState.complete
          : _CaptureState.rejected;
      _message = analysis.valid
          ? 'Ringkasan gerakan berhasil dihitung.'
          : analysis.rejectionReason ?? 'Data sensor belum memenuhi syarat.';
    });
    if (analysis.valid) await _saveAnalysis(analysis);
  }

  Future<void> _stopCapture() async {
    _timer?.cancel();
    await _subscription?.cancel();
    await _gyroSubscription?.cancel();
    if (!mounted) return;
    setState(() {
      _captureState = _CaptureState.rejected;
      _message = 'Pengukuran dihentikan. Data sesi ini tidak disimpan.';
    });
  }

  Future<void> _saveAnalysis(TremorAnalysis analysis) async {
    setState(() {
      _saving = true;
      _saveError = null;
    });
    widget.appState.attachScanToJourney(
      tab: 'hand_tremor',
      label:
          'Metrik gerakan eksploratif ($_posture): RMS ${analysis.rmsAcceleration.toStringAsFixed(3)} m/s², puncak ${analysis.dominantFrequencyHz.toStringAsFixed(1)} Hz',
    );
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: _measurementId ??= _createId(),
          instrumentId: 'hand_tremor',
          sourceType: 'accelerometer',
          measuredAt: DateTime.now(),
          qualityStatus: 'indicative',
          protocolVersion: 'hand-motion-0.2',
          algorithmVersion: 'accel-gyro-dft-0.2',
          result: {
            'rms_acceleration_m_s2': analysis.rmsAcceleration,
            'dominant_frequency_hz': analysis.dominantFrequencyHz,
            'band_power_4_12_ratio': analysis.bandPower4To12Ratio,
            if (analysis.gyroRmsRadPerSec != null)
              'gyro_rms_rad_s': analysis.gyroRmsRadPerSec,
            'posture': _posture,
            'sample_count': analysis.sampleCount,
          },
          metadata: {
            'platform': 'android',
            'mean_sample_hz': analysis.meanSampleHz,
            'sample_jitter_ratio': analysis.sampleJitterRatio,
            'gyro_sample_count': _gyroSamples.length,
            'protocol_note':
                'Metrik gerakan eksploratif, bukan klasifikasi klinis.',
          },
        ),
      );
    } catch (_) {
      if (mounted) {
        setState(
          () => _saveError =
              'Ringkasan tampil, tetapi belum tersimpan di riwayat.',
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  String _createId() {
    final bytes = List<int>.generate(16, (_) => Random.secure().nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex = bytes
        .map((value) => value.toRadixString(16).padLeft(2, '0'))
        .join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }

  void _showHistory() {
    final future = widget.appState.getHealthMeasurementHistory(
      instrumentId: 'hand_tremor',
      limit: 30,
    );
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: SizedBox(
          height: MediaQuery.sizeOf(sheetContext).height * 0.7,
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.all(18),
                child: Text(
                  'Riwayat metrik gerak',
                  style: AppTypography.titleLarge.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              Expanded(
                child: FutureBuilder<List<HealthMeasurementEntity>>(
                  future: future,
                  builder: (context, snapshot) {
                    if (snapshot.connectionState == ConnectionState.waiting) {
                      return const Center(child: CircularProgressIndicator());
                    }
                    if (snapshot.hasError) {
                      return const Center(
                        child: Text(
                          'Riwayat belum dapat dimuat. Periksa koneksi dan akun.',
                        ),
                      );
                    }
                    final records =
                        snapshot.data ?? const <HealthMeasurementEntity>[];
                    if (records.isEmpty) {
                      return const Center(
                        child: Text('Belum ada catatan gerakan tersimpan.'),
                      );
                    }
                    return ListView.builder(
                      itemCount: records.length,
                      itemBuilder: (context, index) {
                        final record = records[index];
                        final time = record.measuredAt;
                        return ListTile(
                          leading: const CircleAvatar(
                            child: Icon(Icons.sensors_rounded),
                          ),
                          title: Text(
                            '${record.result['dominant_frequency_hz']} Hz · RMS ${record.result['rms_acceleration_m_s2']} m/s²',
                          ),
                          subtitle: Text(
                            '${time.day}/${time.month}/${time.year} ${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')} · eksploratif',
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isCapturing = _captureState == _CaptureState.capturing;
    return Scaffold(
      backgroundColor: AppColors.surfaceSoft,
      appBar: AppBar(
        title: Text(
          'Pemeriksaan gerakan tangan',
          style: AppTypography.titleLarge.copyWith(
            color: AppColors.navy800,
            fontWeight: FontWeight.bold,
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 8, 18, 24),
          children: [
            FrostedGlassCard(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Sensor akselerometer · eksploratif',
                    style: TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 18,
                      color: AppColors.navy800,
                    ),
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Sesi ini merangkum gerakan perangkat. Nilai tidak mengukur diagnosis tremor dan dapat berubah karena posisi, genggaman, sensor, atau gerakan sukarela.',
                  ),
                  const SizedBox(height: 14),
                  const _TremorInstruction(
                    text: 'Duduk dan sangga lengan pada permukaan yang nyaman.',
                  ),
                  const _TremorInstruction(
                    text: 'Letakkan ponsel dengan aman di atas telapak tangan; jangan berdiri atau mengangkatnya tinggi.',
                  ),
                  const _TremorInstruction(
                    text: 'Diamkan tangan selama 15 detik. Hentikan jika terasa tidak nyaman.',
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            FrostedGlassCard(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        label: const Text('Istirahat'),
                        selected: _posture == 'istirahat',
                        onSelected: isCapturing ? null : (_) => setState(() => _posture = 'istirahat'),
                      ),
                      ChoiceChip(
                        label: const Text('Postural'),
                        selected: _posture == 'postural',
                        onSelected: isCapturing ? null : (_) => setState(() => _posture = 'postural'),
                      ),
                      ChoiceChip(
                        label: const Text('Kinetik'),
                        selected: _posture == 'kinetik',
                        onSelected: isCapturing ? null : (_) => setState(() => _posture = 'kinetik'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    value: _consent,
                    onChanged: isCapturing
                        ? null
                        : (value) => setState(() => _consent = value ?? false),
                    title: const Text(
                      'Saya setuju sensor gerak dipakai untuk menghitung ringkasan dan menyimpan metrik hasil di riwayat akun.',
                    ),
                    controlAffinity: ListTileControlAffinity.leading,
                  ),
                  if (isCapturing) ...[
                    const SizedBox(height: 8),
                    LinearProgressIndicator(value: _progress),
                    const SizedBox(height: 8),
                    Text(
                      '${(15 * (1 - _progress)).ceil()} detik tersisa · ${_samples.length} sampel diterima',
                      textAlign: TextAlign.center,
                    ),
                    if (_samples.length > 2) ...[
                      const SizedBox(height: 12),
                      SizedBox(
                        height: 60,
                        child: CustomPaint(
                          painter: _TremorWaveformPainter(
                            _samples.takeLast(100).toList(),
                          ),
                        ),
                      ),
                    ],
                    TextButton.icon(
                      onPressed: _stopCapture,
                      icon: const Icon(Icons.stop_circle_outlined),
                      label: const Text('Hentikan pengukuran'),
                    ),
                  ],
                  if (_message != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 10),
                      child: Text(
                        _message!,
                        textAlign: TextAlign.center,
                        style: const TextStyle(color: AppColors.textMuted),
                      ),
                    ),
                  const SizedBox(height: 12),
                  FilledButton.icon(
                    onPressed: _consent && !isCapturing ? _startCapture : null,
                    icon: Icon(
                      isCapturing
                          ? Icons.sensors_rounded
                          : Icons.play_arrow_rounded,
                    ),
                    label: Text(
                      isCapturing ? 'Mengukur…' : 'Mulai pengukuran 15 detik',
                    ),
                  ),
                ],
              ),
            ),
            if (_analysis != null &&
                _captureState == _CaptureState.complete) ...[
              const SizedBox(height: 12),
              FrostedGlassCard(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Ringkasan gerakan',
                      style: AppTypography.titleLarge.copyWith(
                        color: AppColors.navy800,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      'RMS akselerasi: ${_analysis!.rmsAcceleration.toStringAsFixed(3)} m/s²',
                    ),
                    Text(
                      'Frekuensi dominan: ${_analysis!.dominantFrequencyHz.toStringAsFixed(1)} Hz',
                    ),
                    Text(
                      'Rasio daya pita 4–12 Hz: ${(_analysis!.bandPower4To12Ratio * 100).toStringAsFixed(0)}% · Postur: $_posture',
                    ),
                    if (_analysis!.gyroRmsRadPerSec != null)
                      Text(
                        'RMS giroskop: ${_analysis!.gyroRmsRadPerSec!.toStringAsFixed(3)} rad/s',
                      ),
                    Text(
                      'Sampel: ${_analysis!.sampleCount} · rata-rata ${_analysis!.meanSampleHz.toStringAsFixed(1)} Hz',
                    ),
                    const SizedBox(height: 10),
                    const Text(
                      'Angka ini adalah fitur sinyal eksploratif, bukan skor keparahan atau diagnosis. Perubahan kondisi perlu dinilai tenaga kesehatan.',
                    ),
                    if (_saving)
                      const Padding(
                        padding: EdgeInsets.only(top: 10),
                        child: LinearProgressIndicator(),
                      ),
                    if (_saveError != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 10),
                        child: Text(
                          _saveError!,
                          style: const TextStyle(color: AppColors.rose600),
                        ),
                      ),
                    if (_saveError != null)
                      Align(
                        alignment: Alignment.centerRight,
                        child: TextButton.icon(
                          onPressed: _saving
                              ? null
                              : () => _saveAnalysis(_analysis!),
                          icon: const Icon(Icons.refresh_rounded),
                          label: const Text('Coba simpan lagi'),
                        ),
                      ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: _showHistory,
              icon: const Icon(Icons.history_rounded),
              label: const Text('Riwayat metrik gerakan'),
            ),
          ],
        ),
      ),
    );
  }
}

class _TremorInstruction extends StatelessWidget {
  final String text;
  const _TremorInstruction({required this.text});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 6),
    child: Row(
      children: [
        const Icon(
          Icons.check_circle_outline_rounded,
          size: 18,
          color: AppColors.sky600,
        ),
        const SizedBox(width: 8),
        Expanded(child: Text(text, style: const TextStyle(fontSize: 13))),
      ],
    ),
  );
}

class _TremorWaveformPainter extends CustomPainter {
  final List<TremorSample> samples;
  const _TremorWaveformPainter(this.samples);

  @override
  void paint(Canvas canvas, Size size) {
    if (samples.length < 2) return;
    final magnitudes = samples
        .map(
          (sample) => sqrt(
            sample.x * sample.x + sample.y * sample.y + sample.z * sample.z,
          ),
        )
        .toList(growable: false);
    final average = magnitudes.reduce((a, b) => a + b) / magnitudes.length;
    final centered = magnitudes
        .map((value) => value - average)
        .toList(growable: false);
    final maxAmplitude = centered
        .map((value) => value.abs())
        .reduce(max)
        .clamp(0.02, 10.0);
    final path = Path();
    for (var i = 0; i < centered.length; i++) {
      final x = i / (centered.length - 1) * size.width;
      final y =
          size.height / 2 - centered[i] / maxAmplitude * (size.height * 0.44);
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    canvas.drawPath(
      path,
      Paint()
        ..color = AppColors.sky600
        ..strokeWidth = 1.8
        ..style = PaintingStyle.stroke,
    );
  }

  @override
  bool shouldRepaint(covariant _TremorWaveformPainter oldDelegate) =>
      oldDelegate.samples != samples;
}

extension<T> on Iterable<T> {
  List<T> takeLast(int count) {
    final list = toList(growable: false);
    return list.length <= count ? list : list.sublist(list.length - count);
  }
}
