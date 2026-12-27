import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:sensors_plus/sensors_plus.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/early_detection/motor_answer_sheets.dart';
import '../../domain/services/tremor_signal_processor.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/screening_charts.dart';
import '../widgets/screening_flow_shell.dart';
import '../widgets/healty_app_bar.dart';
import '../../domain/entities/chat_result_context.dart';
import '../../domain/entities/soap_save_entities.dart';

enum _CaptureState { idle, countdown, capturing, complete, rejected }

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
  int _countdownSec = 3;
  int _startMicros = 0;
  double _progress = 0;
  String? _message;
  String? _saveError;
  TremorAnalysis? _analysis;
  String? _measurementId;
  String _posture = 'istirahat';
  String _handSide = 'right';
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

  Future<void> _startCountdownThenCapture() async {
    if (!_consent ||
        _captureState == _CaptureState.capturing ||
        _captureState == _CaptureState.countdown) {
      return;
    }
    await _subscription?.cancel();
    await _gyroSubscription?.cancel();
    _timer?.cancel();
    _samples.clear();
    _gyroSamples.clear();
    _measurementId = null;

    setState(() {
      _captureState = _CaptureState.countdown;
      _countdownSec = 3;
      _analysis = null;
      _saveError = null;
      _progress = 0;
      _message = 'Posisikan tangan Anda diam. Perekaman dimulai setelah hitung mundur 3 detik…';
    });
    HapticFeedback.lightImpact();

    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted || _captureState != _CaptureState.countdown) {
        timer.cancel();
        return;
      }
      if (_countdownSec > 1) {
        HapticFeedback.lightImpact();
        setState(() => _countdownSec--);
      } else {
        timer.cancel();
        _beginActualCapture();
      }
    });
  }

  void _beginActualCapture() {
    HapticFeedback.mediumImpact();
    setState(() {
      _captureState = _CaptureState.capturing;
      _progress = 0;
      _message = 'Mengambil data sensor gerak… tahan posisi dengan nyaman.';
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
    if (_gyroSamples.isNotEmpty &&
        micros <= _gyroSamples.last.timestampMicros) {
      return;
    }
    _gyroSamples.add(
      TremorSample(timestampMicros: micros, x: event.x, y: event.y, z: event.z),
    );
  }

  void _onSensorError(Object error) {
    _timer?.cancel();
    _subscription?.cancel();
    _gyroSubscription?.cancel();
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
    HapticFeedback.heavyImpact();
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
      _message = 'Tes dihentikan. Data sesi ini tidak disimpan.';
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
          'Getaran tangan ($_handSide, $_posture): kekuatan ${analysis.rmsAcceleration.toStringAsFixed(3)} m/s², puncak ${analysis.dominantFrequencyHz.toStringAsFixed(1)} Hz',
    );
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: _measurementId ??= generateUuidV4(),
          instrumentId: 'hand_tremor',
          sourceType: 'accelerometer',
          measuredAt: DateTime.now().toUtc(),
          qualityStatus: 'indicative',
          protocolVersion: 'hand-motion-2.0',
          algorithmVersion: 'accel-gyro-hann-dft-2.0',
          result: {
            'rms_acceleration_m_s2': analysis.rmsAcceleration,
            'dominant_frequency_hz': analysis.dominantFrequencyHz,
            'band_power_4_12_ratio': analysis.bandPower4To12Ratio,
            'gyro_rms_rad_s': ?analysis.gyroRmsRadPerSec,
            'posture': _posture,
            'hand_side': _handSide,
            'sample_count': analysis.sampleCount,
            'answer_sheet': buildTremorAnswerSheet(
              hand: _handSide,
              posture: _posture,
              rms: analysis.rmsAcceleration,
              frequencyHz: analysis.dominantFrequencyHz,
              bandRatio: analysis.bandPower4To12Ratio,
              sampleCount: analysis.sampleCount,
            ),
          },
          metadata: {
            'platform': 'android',
            'hand_side': _handSide,
            'posture': _posture,
            'mean_sample_hz': analysis.meanSampleHz,
            'sample_jitter_ratio': analysis.sampleJitterRatio,
            'gyro_sample_count': _gyroSamples.length,
            'reliability_grade': analysis.sampleJitterRatio <= 0.15
                ? 'high'
                : 'medium',
            'protocol_note':
                'Angka getaran tangan ini perkiraan awal, bukan diagnosis.',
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
                  'Riwayat Getaran Tangan',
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
                      return const Center(
                        child: ContentSkeleton(
                          layout: SkeletonLayout.media,
                          count: 1,
                        ),
                      );
                    }
                    if (snapshot.hasError) {
                      return const Center(
                        child: Text(
                          'Riwayat belum bisa dimuat. Periksa koneksi dan akun.',
                        ),
                      );
                    }
                    final records =
                        snapshot.data ?? const <HealthMeasurementEntity>[];
                    if (records.isEmpty) {
                      return const Center(
                        child: Text(
                          'Belum ada catatan getaran tangan tersimpan.',
                        ),
                      );
                    }
                    return ListView.builder(
                      itemCount: records.length,
                      itemBuilder: (context, index) {
                        final record = records[index];
                        final time = record.measuredAt.toLocal();
                        final posture = record.result['posture'] ?? 'tes awal';
                        final hand = record.result['hand_side'] ?? '';
                        return ListTile(
                          leading: const CircleAvatar(
                            child: Icon(Icons.sensors_rounded),
                          ),
                          title: Text(
                            '${record.result['dominant_frequency_hz']} Hz · RMS ${record.result['rms_acceleration_m_s2']} m/s²',
                          ),
                          subtitle: Text(
                            '${time.day}/${time.month}/${time.year} ${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')} · $posture${hand != "" ? " ($hand)" : ""}',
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

  ScreeningStage get _stage => switch (_captureState) {
    _CaptureState.idle || _CaptureState.rejected => ScreeningStage.prepare,
    _CaptureState.countdown || _CaptureState.capturing => ScreeningStage.active,
    _CaptureState.complete => ScreeningStage.result,
  };

  @override
  Widget build(BuildContext context) {
    final isBusy =
        _captureState == _CaptureState.capturing ||
        _captureState == _CaptureState.countdown;
    return Scaffold(
      backgroundColor: AppColors.surfaceSoft,
      appBar: HealtyAppBar(
        title: 'Rekam Getaran Tangan',
        actions: const [ScreeningEvidenceButton(EvidenceTopic.handTremor)],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 8, 18, 24),
          children: [
            ScreeningStageStepper(current: _stage, includePractice: false),
            const SizedBox(height: 12),
            FrostedGlassCard(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Sensor gerak ponsel · perkiraan awal',
                    style: TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 18,
                      color: AppColors.navy800,
                    ),
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Sesi ini merangkum kekuatan getaran tangan Anda (1–15 Hz). '
                    'Nilai ini bukan diagnosis tremor dan dapat berubah karena posisi, cara pegang, atau sensor.',
                  ),
                  const SizedBox(height: 12),
                  const _TremorInstruction(
                    text: 'Pilih sisi tangan (Kanan/Kiri) dan posisi tes (Istirahat / Menahan / Bergerak).',
                  ),
                  const _TremorInstruction(
                    text: 'Setelah menekan mulai, Anda punya 3 detik untuk menenangkan tangan.',
                  ),
                  const _TremorInstruction(
                    text: 'Diamkan tangan 15 detik hingga getaran selesai. Hentikan bila tidak nyaman.',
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
                  Text('Sisi Tangan', style: AppTypography.caption),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        label: const Text('Tangan Kanan'),
                        selected: _handSide == 'right',
                        onSelected: isBusy
                            ? null
                            : (_) => setState(() => _handSide = 'right'),
                      ),
                      ChoiceChip(
                        label: const Text('Tangan Kiri'),
                        selected: _handSide == 'left',
                        onSelected: isBusy
                            ? null
                            : (_) => setState(() => _handSide = 'left'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Text('Posisi Tes', style: AppTypography.caption),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        label: const Text('Istirahat'),
                        selected: _posture == 'istirahat',
                        onSelected: isBusy
                            ? null
                            : (_) => setState(() => _posture = 'istirahat'),
                      ),
                      ChoiceChip(
                        label: const Text('Menahan'),
                        selected: _posture == 'postural',
                        onSelected: isBusy
                            ? null
                            : (_) => setState(() => _posture = 'postural'),
                      ),
                      ChoiceChip(
                        label: const Text('Bergerak'),
                        selected: _posture == 'kinetik',
                        onSelected: isBusy
                            ? null
                            : (_) => setState(() => _posture = 'kinetik'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    value: _consent,
                    onChanged: isBusy
                        ? null
                        : (value) => setState(() => _consent = value ?? false),
                    title: const Text(
                      'Saya setuju sensor gerak dipakai untuk menghitung ringkasan dan menyimpan hasilnya di riwayat akun.',
                    ),
                    controlAffinity: ListTileControlAffinity.leading,
                  ),
                  if (_captureState == _CaptureState.countdown) ...[
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.symmetric(vertical: 18),
                      decoration: BoxDecoration(
                        color: AppColors.navy800,
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Column(
                        children: [
                          Text(
                            'DIAMKAN POSISI TANGAN',
                            style: AppTypography.caption.copyWith(
                              color: Colors.white70,
                            ),
                          ),
                          Text(
                            '$_countdownSec',
                            style: const TextStyle(
                              fontSize: 44,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  if (_captureState == _CaptureState.capturing) ...[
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
                      label: const Text('Hentikan Tes'),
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
                    onPressed: _consent && !isBusy
                        ? _startCountdownThenCapture
                        : null,
                    icon: Icon(
                      isBusy ? Icons.sensors_rounded : Icons.play_arrow_rounded,
                    ),
                    label: Text(
                      _captureState == _CaptureState.countdown
                          ? 'Bersiap ($_countdownSec)...'
                          : (_captureState == _CaptureState.capturing
                                ? 'Mengukur…'
                                : 'Mulai Tes (3 Detik Siap + 15 Detik)'),
                    ),
                  ),
                ],
              ),
            ),
            if (_analysis != null &&
                _captureState == _CaptureState.complete) ...[
              const SizedBox(height: 14),
              ScreeningResultCard(
                title:
                    'Ringkasan Getaran Tangan (${_handSide == "right" ? "Kanan" : "Kiri"} · $_posture)',
                status:
                    _analysis!.bandPower4To12Ratio >= 0.55 &&
                        _analysis!.rmsAcceleration >= 0.35
                    ? IndicativeStatus.monitor
                    : IndicativeStatus.normal,
                reliability: _analysis!.sampleJitterRatio <= 0.15
                    ? ReliabilityGrade.high
                    : ReliabilityGrade.medium,
                reliabilityNote:
                    '${_analysis!.sampleCount} sampel @ ${_analysis!.meanSampleHz.toStringAsFixed(1)} Hz (jitter ${(_analysis!.sampleJitterRatio * 100).toStringAsFixed(0)}%)',
                metrics: [
                  ScreeningMetricTile(
                    label: 'Getaran Paling Kuat',
                    value:
                        '${_analysis!.dominantFrequencyHz.toStringAsFixed(1)} Hz',
                    sublabel: 'Pita 3–12 Hz',
                  ),
                  ScreeningMetricTile(
                    label: 'Kekuatan Getaran',
                    value:
                        '${_analysis!.rmsAcceleration.toStringAsFixed(3)} m/s²',
                    sublabel: _analysis!.gyroRmsRadPerSec != null
                        ? 'Gyro ${_analysis!.gyroRmsRadPerSec!.toStringAsFixed(2)} rad/s'
                        : 'Akselerometer',
                  ),
                  ScreeningMetricTile(
                    label: 'Kekuatan Getaran 4–12 Hz',
                    value: '${(_analysis!.bandPower4To12Ratio * 100).round()}%',
                    sublabel: 'Posisi $_posture',
                  ),
                ],
                chart: _analysis!.spectrumBins.isNotEmpty
                    ? SpectrumBarChart(
                        title: 'Kekuatan Getaran per Frekuensi (1–15 Hz)',
                        bins: _analysis!.spectrumBins,
                        peakHz: _analysis!.dominantFrequencyHz,
                      )
                    : null,
                interpretation:
                    'Getaran paling kuat berada pada ${_analysis!.dominantFrequencyHz.toStringAsFixed(1)} Hz '
                    'dengan kekuatan getaran ${_analysis!.rmsAcceleration.toStringAsFixed(3)} m/s² dan daya pita 4–12 Hz '
                    'sebesar ${(_analysis!.bandPower4To12Ratio * 100).round()}%. '
                    'Angka ini perkiraan awal dari sinyal getaran, bukan diagnosis tremor.',
                whenToSeeDoctor: 'Periksakan ke dokter saraf bila getaran tangan muncul saat istirahat atau mengganggu aktivitas makan, minum, dan menulis.',
                shareableSummary:
                    'BantuSehat · Getaran Tangan ($_handSide/$_posture): ${_analysis!.dominantFrequencyHz.toStringAsFixed(1)} Hz, kekuatan ${_analysis!.rmsAcceleration.toStringAsFixed(3)} m/s²',
                saving: _saving,
                saveError: _saveError,
                onRetrySave: () => _saveAnalysis(_analysis!),
                onRetake: _startCountdownThenCapture,
                onConsultAi: () {
                  final summary =
                      'Ringkasan getaran tangan ($_handSide · $_posture): puncak ${_analysis!.dominantFrequencyHz.toStringAsFixed(1)} Hz, '
                      'kekuatan ${_analysis!.rmsAcceleration.toStringAsFixed(3)} m/s², daya pita 4–12 Hz ${(_analysis!.bandPower4To12Ratio * 100).round()}%. '
                      'Mohon jelaskan arti hasil perkiraan awal ini dan langkah selanjutnya.';
                  widget.appState.attachScanToJourney(
                    tab: 'hand_tremor',
                    label:
                        'Getaran Tangan ($_handSide/$_posture): ${_analysis!.dominantFrequencyHz.toStringAsFixed(1)} Hz, kekuatan ${_analysis!.rmsAcceleration.toStringAsFixed(3)} m/s²',
                  );
                  widget.appState.prepareChatDraft(
                    summary,
                    resultContext: ChatResultContext.of(
                      'Getaran Tangan',
                      SoapSources(measurementRecordIds: [?_measurementId]),
                    ),
                  );
                  Navigator.of(context).popUntil((r) => r.isFirst);
                },
              ),
            ],
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: _showHistory,
              icon: const Icon(Icons.history_rounded),
              label: const Text('Riwayat Getaran Tangan'),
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
