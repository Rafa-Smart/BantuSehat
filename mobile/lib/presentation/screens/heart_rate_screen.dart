import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:heart_bpm/heart_bpm.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/heart_rate_entity.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../../domain/services/ppg_signal_processor.dart';
import '../state/healty_app_state.dart';
import '../widgets/save_to_soap_sheet.dart';

enum _PpgPhase { idle, measuring, completed, rejected }

class HeartRateScreen extends StatefulWidget {
  final HealtyAppState appState;
  final bool autoStartCamera;

  const HeartRateScreen({
    super.key,
    required this.appState,
    this.autoStartCamera = true,
  });

  @override
  State<HeartRateScreen> createState() => _HeartRateScreenState();
}

class _HeartRateScreenState extends State<HeartRateScreen> {
  static const int _warmupMs = 4000;
  static const int _measureDurationMs = 20000;

  _PpgPhase _phase = _PpgPhase.idle;
  double _progress = 0.0;
  int? _liveBpm;
  String? _statusMessage;
  HeartRateResult? _result;
  int? _measureStartMs;
  Timer? _progressTimer;

  final List<HeartRateSample> _samples = [];
  final List<double> _liveWaveform = [];
  final List<int> _stabilizedBpmReadings = [];
  final TextEditingController _manualBpmController = TextEditingController();

  @override
  void initState() {
    super.initState();
    widget.appState.addListener(_onAppStateChanged);
    _statusMessage = 'Tempelkan ujung jari telunjuk dengan lembut menutupi kamera belakang & lampu flash, lalu tekan Mulai.';
  }

  @override
  void dispose() {
    widget.appState.removeListener(_onAppStateChanged);
    _progressTimer?.cancel();
    _manualBpmController.dispose();
    super.dispose();
  }

  void _onAppStateChanged() {
    if (mounted) setState(() {});
  }

  void _startMeasurement() {
    HapticFeedback.mediumImpact();
    _progressTimer?.cancel();
    _samples.clear();
    _liveWaveform.clear();
    _stabilizedBpmReadings.clear();

    final nowMs = DateTime.now().millisecondsSinceEpoch;
    _measureStartMs = nowMs;

    setState(() {
      _phase = _PpgPhase.measuring;
      _progress = 0.0;
      _liveBpm = null;
      _result = null;
      _statusMessage = 'Kalibrasi kamera & flash (4 dtk)... Jaga jari tetap diam menutupi lensa.';
    });

    _progressTimer = Timer.periodic(const Duration(milliseconds: 250), (timer) {
      if (!mounted || _phase != _PpgPhase.measuring) {
        timer.cancel();
        return;
      }
      final startMs = _measureStartMs ?? DateTime.now().millisecondsSinceEpoch;
      final elapsed = DateTime.now().millisecondsSinceEpoch - startMs;
      final pct = (elapsed / _measureDurationMs).clamp(0.0, 1.0);

      if (elapsed >= _measureDurationMs) {
        timer.cancel();
        _finalizeMeasurement();
        return;
      }

      final remainingSec = ((_measureDurationMs - elapsed) / 1000).ceil();
      setState(() {
        _progress = pct;
        if (elapsed < _warmupMs) {
          _statusMessage =
              'Menstabilkan cahaya (${((_warmupMs - elapsed) / 1000).ceil()} dtk)... Jaga jari tetap diam.';
        } else {
          _statusMessage =
              'Mengukur dengan HeartBPM + filter akurasi... ($remainingSec dtk tersisa)';
        }
      });
    });
  }

  void _onRawSensorData(SensorValue value) {
    if (!mounted || _phase != _PpgPhase.measuring) return;
    final tsMs = value.time.millisecondsSinceEpoch;
    final startMs = _measureStartMs ?? tsMs;
    if (tsMs - startMs < _warmupMs) return;

    final intensity = value.value.toDouble();
    _samples.add(HeartRateSample(timestampMs: tsMs, redIntensity: intensity));
    setState(() {
      _liveWaveform.add(intensity);
      if (_liveWaveform.length > 120) {
        _liveWaveform.removeAt(0);
      }
    });
  }

  void _onHeartBpmUpdate(int bpm) {
    if (!mounted || _phase != _PpgPhase.measuring) return;
    if (bpm < PpgSignalProcessor.minBpm || bpm > PpgSignalProcessor.maxBpm) {
      return;
    }
    final startMs = _measureStartMs ?? DateTime.now().millisecondsSinceEpoch;
    final elapsed = DateTime.now().millisecondsSinceEpoch - startMs;
    if (elapsed < _warmupMs) return;

    _stabilizedBpmReadings.add(bpm);
    setState(() {
      _liveBpm = bpm;
    });
  }

  void _finalizeMeasurement() {
    if (!mounted) return;

    // 1. Evaluate waveform quality via pure-Dart DSP SQI
    final dspOutput = PpgSignalProcessor.analyzeSamples(_samples);

    // 2. Evaluate stabilized median from HeartBPM readings (trimmed outliers)
    final validReadings = List<int>.from(_stabilizedBpmReadings)..sort();
    if (validReadings.length < 4 && !dspOutput.isValid) {
      HapticFeedback.vibrate();
      setState(() {
        _phase = _PpgPhase.rejected;
        _progress = 0.0;
        _statusMessage = dspOutput.rejectionReason ?? 'Denyut belum terbaca stabil. Pastikan jari menutup kamera & flash tanpa menekan terlalu keras.';
      });
      return;
    }

    int finalBpm;
    double confidence;
    PpgSignalQuality quality;

    if (validReadings.length >= 4) {
      final medianBpm = validReadings[validReadings.length ~/ 2];
      final inliers = validReadings
          .where((v) => (v - medianBpm).abs() <= 12)
          .toList(growable: false);
      if (inliers.length < 3) {
        HapticFeedback.vibrate();
        setState(() {
          _phase = _PpgPhase.rejected;
          _progress = 0.0;
          _statusMessage = 'Hasil berubah terlalu drastis akibat gerakan jari. Silakan ulangi dengan tangan tenang.';
        });
        return;
      }
      final avgInlier =
          inliers.reduce((a, b) => a + b) / inliers.length.toDouble();
      final spread =
          inliers
              .map((v) => math.pow(v - avgInlier, 2))
              .reduce((a, b) => a + b) /
          inliers.length;
      final stdDevBpm = math.sqrt(spread);
      final consistency = (1.0 - (stdDevBpm / 14.0)).clamp(0.0, 1.0);

      if (dspOutput.isValid && dspOutput.bpm != null) {
        // Cross-check HeartBPM EMA & DSP autocorrelation: weighted consensus
        final diff = (avgInlier - dspOutput.bpm!).abs();
        finalBpm = diff <= 8
            ? ((avgInlier * 0.55) + (dspOutput.bpm! * 0.45)).round()
            : avgInlier.round();
        confidence = ((consistency * 0.5) + (dspOutput.confidenceScore * 0.5))
            .clamp(0.0, 1.0);
      } else {
        finalBpm = avgInlier.round();
        confidence = (consistency * 0.85).clamp(0.0, 1.0);
      }

      if (confidence < 0.52) {
        HapticFeedback.vibrate();
        setState(() {
          _phase = _PpgPhase.rejected;
          _progress = 0.0;
          _statusMessage =
              'Kualitas sinyal masih lemah (${(confidence * 100).round()}%). Ulangi dengan posisi jari lebih stabil.';
        });
        return;
      }

      quality = confidence >= 0.78
          ? PpgSignalQuality.good
          : PpgSignalQuality.fair;
    } else {
      finalBpm = dspOutput.bpm!;
      confidence = dspOutput.confidenceScore;
      quality = dspOutput.quality;
    }

    HapticFeedback.heavyImpact();
    final result = HeartRateResult(
      bpm: finalBpm.clamp(PpgSignalProcessor.minBpm, PpgSignalProcessor.maxBpm),
      quality: quality,
      confidenceScore: confidence,
      category: HeartRateCategory.fromBpm(finalBpm),
      measuredAt: DateTime.now(),
      waveformSamples: dspOutput.filteredWaveform.isNotEmpty
          ? dspOutput.filteredWaveform
          : List<double>.from(_liveWaveform),
    );
    widget.appState.recordHeartRateResult(result);

    setState(() {
      _phase = _PpgPhase.completed;
      _progress = 1.0;
      _result = result;
      _statusMessage = 'Pengukuran selesai.';
    });
  }

  void _submitManualBpm() {
    final parsed = int.tryParse(_manualBpmController.text.trim());
    if (parsed == null || parsed < 30 || parsed > 240) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Masukkan angka BPM valid antara 30 hingga 240.'),
        ),
      );
      return;
    }
    FocusScope.of(context).unfocus();
    final result = HeartRateResult(
      bpm: parsed,
      quality: PpgSignalQuality.good,
      confidenceScore: 1.0,
      category: HeartRateCategory.fromBpm(parsed),
      measuredAt: DateTime.now(),
      isManualEntry: true,
    );
    widget.appState.recordHeartRateResult(result);
    setState(() {
      _phase = _PpgPhase.completed;
      _result = result;
      _statusMessage = 'BPM manual tersimpan.';
    });
  }

  void _consultAiWithResult(HeartRateResult res) {
    widget.appState.prepareChatDraft(
      'Halo Dokter AI, ${res.buildChatSummary()} Tolong jelaskan keterbatasan hasil ini dan kapan saya sebaiknya berkonsultasi dengan tenaga kesehatan.',
    );
    Navigator.of(context).popUntil((route) => route.isFirst);
  }

  void _showMeasurementHistory() {
    final history = widget.appState.getHeartRateHistory();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: SizedBox(
          height: MediaQuery.sizeOf(sheetContext).height * 0.72,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
                child: Text(
                  'Riwayat pengukuran BPM',
                  style: AppTypography.titleLarge.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              Expanded(
                child: FutureBuilder<List<HeartRateResult>>(
                  future: history,
                  builder: (context, snapshot) {
                    if (snapshot.connectionState == ConnectionState.waiting) {
                      return const Center(child: CircularProgressIndicator());
                    }
                    if (snapshot.hasError) {
                      return const Center(
                        child: Text(
                          'Riwayat belum dapat dimuat. Periksa koneksi dan coba lagi.',
                        ),
                      );
                    }
                    final records = snapshot.data ?? const <HeartRateResult>[];
                    if (records.isEmpty) {
                      return const Center(
                        child: Text('Belum ada pengukuran tersimpan.'),
                      );
                    }
                    return ListView.separated(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      itemCount: records.length,
                      separatorBuilder: (_, _) => const Divider(height: 1),
                      itemBuilder: (context, index) {
                        final item = records[index];
                        final time = item.measuredAt.toLocal();
                        final stamp =
                            '${time.day.toString().padLeft(2, '0')}/${time.month.toString().padLeft(2, '0')}/${time.year} • ${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';
                        return ListTile(
                          leading: const CircleAvatar(
                            child: Icon(Icons.favorite_outline_rounded),
                          ),
                          title: Text('${item.bpm} BPM'),
                          subtitle: Text(
                            '$stamp\n${item.isManualEntry ? 'Input manual' : 'Kamera PPG'}${item.isManualEntry ? '' : ' • Mutu sinyal ${item.quality.label}'}',
                          ),
                          isThreeLine: true,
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
    final highContrast = MediaQuery.highContrastOf(context);
    final isRunning = _phase == _PpgPhase.measuring;

    return Scaffold(
      backgroundColor: highContrast ? Colors.white : AppColors.surfaceSoft,
      appBar: AppBar(
        title: Text(
          'Cek Detak Jantung (PPG)',
          style: AppTypography.titleLarge.copyWith(
            color: AppColors.navy800,
            fontWeight: FontWeight.bold,
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 20),
          color: AppColors.navy800,
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
          physics: const BouncingScrollPhysics(),
          children: [
            FrostedGlassCard(
              radius: 24,
              padding: const EdgeInsets.all(20),
              backgroundColor: highContrast
                  ? Colors.white
                  : Colors.white.withValues(alpha: 0.92),
              borderColor: highContrast ? AppColors.textMain : AppColors.sky200,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFE4E6),
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: const Icon(
                          Icons.monitor_heart_rounded,
                          color: AppColors.rose600,
                          size: 26,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Contact PPG Kamera + Flash (HeartBPM)',
                              style: AppTypography.titleMedium.copyWith(
                                color: AppColors.navy800,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            Text(
                              'Kalibrasi 20 detik dengan filter EMA + validasi stabilitas sinyal.',
                              style: AppTypography.caption.copyWith(
                                color: AppColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),

                  if (isRunning && widget.autoStartCamera)
                    Center(
                      child: Column(
                        children: [
                          HeartBPMDialog(
                            context: context,
                            sampleDelay: 1000 ~/ 30,
                            alpha: 0.35,
                            cameraWidgetHeight: 130,
                            cameraWidgetWidth: 160,
                            borderRadius: 16,
                            showTextValues: false,
                            centerLoadingWidget: const Center(
                              child: CircularProgressIndicator(),
                            ),
                            onRawData: _onRawSensorData,
                            onBPM: _onHeartBpmUpdate,
                          ),
                          if (_liveBpm != null) ...[
                            const SizedBox(height: 8),
                            Text(
                              'Pembacaan sementara: $_liveBpm BPM',
                              style: AppTypography.bodySmall.copyWith(
                                color: AppColors.rose600,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ],
                        ],
                      ),
                    )
                  else
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppColors.sky100.withValues(alpha: 0.45),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: AppColors.sky200),
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.fingerprint_rounded,
                            color: AppColors.sky600,
                            size: 28,
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              _statusMessage ?? 'Tempelkan jari menutupi kamera belakang & flash, lalu tekan Mulai.',
                              style: AppTypography.caption.copyWith(
                                color: AppColors.navy800,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),

                  const SizedBox(height: 14),

                  // Live Waveform
                  Container(
                    height: 84,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0B1F33),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: CustomPaint(
                      painter: _PpgWaveformPainter(
                        samples:
                            _result != null &&
                                _result!.waveformSamples.isNotEmpty
                            ? _result!.waveformSamples
                            : _liveWaveform,
                      ),
                    ),
                  ),

                  const SizedBox(height: 12),
                  if (isRunning) ...[
                    ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: LinearProgressIndicator(
                        value: _progress,
                        minHeight: 8,
                        backgroundColor: AppColors.sky100,
                        valueColor: const AlwaysStoppedAnimation<Color>(
                          AppColors.rose600,
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                  ],

                  if (_statusMessage != null)
                    Text(
                      _statusMessage!,
                      textAlign: TextAlign.center,
                      style: AppTypography.bodySmall.copyWith(
                        color: _phase == _PpgPhase.rejected
                            ? AppColors.rose600
                            : AppColors.navy800,
                        fontWeight: FontWeight.w600,
                      ),
                    ),

                  const SizedBox(height: 14),
                  ElevatedButton.icon(
                    onPressed: isRunning ? null : _startMeasurement,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.navy800,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    icon: const Icon(Icons.favorite_rounded, size: 20),
                    label: Text(
                      isRunning
                          ? 'Sedang Mengukur (20 Detik)...'
                          : (_result != null || _phase == _PpgPhase.rejected
                                ? 'Ukur Ulang Detak Jantung'
                                : 'Mulai Ukur Detak Jantung'),
                      style: const TextStyle(fontWeight: FontWeight.bold),
                    ),
                  ),
                ],
              ),
            ),

            if (_result != null) ...[
              const SizedBox(height: 18),
              if (widget.appState.heartRateHistoryError != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(
                    widget.appState.heartRateHistoryError!,
                    style: AppTypography.caption.copyWith(color: AppColors.rose600),
                  ),
                ),
              FrostedGlassCard(
                radius: 24,
                padding: const EdgeInsets.all(20),
                backgroundColor: Colors.white,
                borderColor: _result!.isExtreme
                    ? AppColors.rose500
                    : AppColors.sky200,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          '${_result!.bpm} BPM',
                          style: AppTypography.displayLarge.copyWith(
                            fontSize: 38,
                            color: AppColors.navy800,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 6,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.sky100,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            'Hasil indikatif',
                            style: TextStyle(
                              color: AppColors.navy800,
                              fontWeight: FontWeight.bold,
                              fontSize: 12,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      _result!.isManualEntry
                          ? 'Sumber: Input manual oximeter/smartwatch'
                          : 'Kualitas teknis sinyal: ${_result!.quality.label} (skor internal bukan probabilitas akurasi)',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.textMuted,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppColors.sky100.withValues(alpha: 0.45),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        'Hasil dari kamera ini bersifat indikatif, bukan diagnosis atau EKG. Rentang denyut dipengaruhi usia, kondisi, aktivitas, obat, dan gejala. Jika disertai nyeri dada, sesak napas, pingsan, atau pusing berat, segera cari pertolongan medis.',
                        style: AppTypography.caption.copyWith(
                          color: AppColors.navy800,
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    ElevatedButton.icon(
                      onPressed: () => _consultAiWithResult(_result!),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.sky600,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      icon: const Icon(Icons.chat_bubble_outline_rounded),
                      label: const Text(
                        'Konsultasikan ke Dokter AI',
                        style: TextStyle(fontWeight: FontWeight.bold),
                      ),
                    ),
                    // Seperti web: tombol muncul setelah pengukuran tersimpan.
                    ListenableBuilder(
                      listenable: widget.appState,
                      builder: (context, _) {
                        final savedId = widget.appState.latestHeartRate?.id ?? '';
                        if (savedId.isEmpty) return const SizedBox.shrink();
                        return Padding(
                          padding: const EdgeInsets.only(top: 10),
                          child: SaveToSoapButton(
                            secondary: true,
                            sources: SoapSources(measurementRecordIds: [savedId]),
                            onOpenRecord: (id) =>
                                openSavedSoapInApp(context, widget.appState, id),
                          ),
                        );
                      },
                    ),
                  ],
                ),
              ),
            ],

            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: _showMeasurementHistory,
              icon: const Icon(Icons.history_rounded),
              label: const Text('Lihat riwayat pengukuran'),
            ),

            const SizedBox(height: 18),
            // Optional Manual Input Card (for Oximeter / Smartwatch)
            FrostedGlassCard(
              radius: 20,
              padding: const EdgeInsets.all(16),
              backgroundColor: Colors.white.withValues(alpha: 0.9),
              borderColor: AppColors.sky200,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Punya Oximeter / Smartwatch?',
                    style: AppTypography.titleMedium.copyWith(
                      color: AppColors.navy800,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Masukkan angka BPM manual untuk langsung dilampirkan ke konsultasi Dokter AI.',
                    style: AppTypography.caption.copyWith(
                      color: AppColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _manualBpmController,
                          keyboardType: TextInputType.number,
                          decoration: InputDecoration(
                            hintText: 'Contoh: 76',
                            suffixText: 'BPM',
                            isDense: true,
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      ElevatedButton(
                        onPressed: _submitManualBpm,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.navy800,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 13,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        child: const Text('Simpan'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PpgWaveformPainter extends CustomPainter {
  final List<double> samples;

  const _PpgWaveformPainter({required this.samples});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0xFF34D399)
      ..strokeWidth = 2.2
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    if (samples.length < 2) {
      final midY = size.height / 2;
      canvas.drawLine(Offset(0, midY), Offset(size.width, midY), paint);
      return;
    }

    final minVal = samples.reduce(math.min);
    final maxVal = samples.reduce(math.max);
    final range = (maxVal - minVal).abs() < 1e-6 ? 1.0 : (maxVal - minVal);

    final path = Path();
    for (var i = 0; i < samples.length; i++) {
      final x = (i / (samples.length - 1)) * size.width;
      final normalized = (samples[i] - minVal) / range;
      final y = size.height - (normalized * (size.height - 8) + 4);
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant _PpgWaveformPainter oldDelegate) => true;
}
