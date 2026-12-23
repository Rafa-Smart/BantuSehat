import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/heart_rate_entity.dart';
import '../../domain/services/ppg_pulse_preview.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../../domain/services/ppg_signal_processor.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/measurements/ppg_waveform.dart';
import '../widgets/measurements/ppg_camera_preview.dart';
import '../widgets/save_to_soap_sheet.dart';
import '../widgets/healty_app_bar.dart';
import '../../core/utils/action_throttle.dart';
import '../../domain/entities/chat_result_context.dart';

enum _PpgPhase { idle, preparing, measuring, completed, rejected }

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

class _HeartRateScreenState extends State<HeartRateScreen>
    with WidgetsBindingObserver {
  static const int _warmupMs = 4000;
  static const int _measureDurationMs = 20000;

  _PpgPhase _phase = _PpgPhase.idle;
  double _progress = 0.0;
  int? _liveBpm;
  String? _statusMessage;
  HeartRateResult? _result;
  int? _measureStartMs;
  Timer? _progressTimer;
  final _cameraSession = ServiceLocator.ppgCameraSession();
  final _pulsePreview = PpgPulsePreview();
  late (String?, String?) _historyState;

  final List<HeartRateSample> _samples = [];
  final List<double> _liveWaveform = [];
  final _waveformRevision = ValueNotifier<int>(0);
  final List<int> _stabilizedBpmReadings = [];
  final TextEditingController _manualBpmController = TextEditingController();
  final ActionThrottle _manualSubmitThrottle = ActionThrottle();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _historyState = _readHistoryState();
    widget.appState.addListener(_onAppStateChanged);
    _statusMessage = 'Tempelkan ujung jari telunjuk dengan lembut menutupi kamera belakang & lampu flash, lalu tekan Mulai.';
  }

  @override
  void didUpdateWidget(covariant HeartRateScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (identical(oldWidget.appState, widget.appState)) return;
    oldWidget.appState.removeListener(_onAppStateChanged);
    _historyState = _readHistoryState();
    widget.appState.addListener(_onAppStateChanged);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    unawaited(_cameraSession.stop());
    widget.appState.removeListener(_onAppStateChanged);
    _progressTimer?.cancel();
    _manualBpmController.dispose();
    _waveformRevision.dispose();
    super.dispose();
  }

  (String?, String?) _readHistoryState() => (
    widget.appState.heartRateHistoryError,
    widget.appState.latestHeartRate?.id,
  );

  void _onAppStateChanged() {
    final next = _readHistoryState();
    if (mounted && next != _historyState) setState(() => _historyState = next);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.paused &&
        state != AppLifecycleState.hidden &&
        state != AppLifecycleState.detached) {
      return;
    }
    if (_phase != _PpgPhase.preparing && _phase != _PpgPhase.measuring) return;
    _progressTimer?.cancel();
    unawaited(_cameraSession.stop());
    _rejectCamera(
      'Pengukuran dihentikan saat aplikasi berada di latar belakang. Silakan ukur ulang.',
    );
  }

  void _rejectCamera(String message) {
    if (!mounted) return;
    setState(() {
      _phase = _PpgPhase.rejected;
      _progress = 0;
      _statusMessage = message;
    });
  }

  Future<void> _startMeasurement() async {
    if (_phase == _PpgPhase.preparing || _phase == _PpgPhase.measuring) return;
    HapticFeedback.mediumImpact();
    _progressTimer?.cancel();
    _samples.clear();
    _liveWaveform.clear();
    _waveformRevision.value++;
    _stabilizedBpmReadings.clear();
    _pulsePreview.reset();

    if (widget.autoStartCamera) {
      setState(() {
        _phase = _PpgPhase.preparing;
        _progress = 0;
        _liveBpm = null;
        _result = null;
        _statusMessage = 'Menyiapkan kamera belakang dan lampu flash…';
      });
      try {
        final started = await _cameraSession.start(_onRawSensorData);
        if (!mounted || !started || _phase != _PpgPhase.preparing) return;
      } catch (_) {
        if (_phase == _PpgPhase.preparing) {
          _rejectCamera(
            'Kamera atau flash belum siap. Periksa izin kamera, lalu ukur ulang atau masukkan nadi manual.',
          );
        }
        return;
      }
    }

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
              'Mengukur perubahan cahaya kamera… ($remainingSec dtk tersisa)';
        }
      });
    });
  }

  void _onRawSensorData(HeartRateSample sample) {
    if (!mounted || _phase != _PpgPhase.measuring) return;
    final tsMs = sample.timestampMs;
    final startMs = _measureStartMs ?? tsMs;
    if (tsMs - startMs < _warmupMs) return;

    final intensity = sample.redIntensity;
    _samples.add(sample);
    final bpm = _pulsePreview.add(sample);
    if (bpm != null) _onHeartBpmUpdate(bpm);
    _liveWaveform.add(intensity);
    if (_liveWaveform.length > 120) _liveWaveform.removeAt(0);
    _waveformRevision.value++;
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
    if (_liveBpm != bpm) setState(() => _liveBpm = bpm);
  }

  void _finalizeMeasurement() {
    if (!mounted) return;

    unawaited(_cameraSession.stop());

    // 1. Evaluate waveform quality via pure-Dart DSP SQI
    final dspOutput = PpgSignalProcessor.analyzeSamples(_samples);

    // 2. Evaluate stabilized median from live readings (trimmed outliers)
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
        // Cross-check live EMA & DSP autocorrelation: weighted consensus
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
    // Spam-klik Simpan setelah nilai valid tidak boleh menulis pengukuran berkali-kali.
    if (!_manualSubmitThrottle.tryAcquire()) return;
    FocusScope.of(context).unfocus();
    _progressTimer?.cancel();
    unawaited(_cameraSession.stop());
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
      resultContext: ChatResultContext.of(
        'Detak jantung ${res.bpm} BPM',
        SoapSources(
          measurementRecordIds: [
            if (widget.appState.latestHeartRate?.id == res.id) res.id,
          ],
        ),
      ),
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
    final isPreparing = _phase == _PpgPhase.preparing;
    final isRunning = _phase == _PpgPhase.measuring;

    return Scaffold(
      backgroundColor: highContrast ? Colors.white : AppColors.surfaceSoft,
      appBar: HealtyAppBar(
        actions: const [ScreeningEvidenceButton(EvidenceTopic.pulse)],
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
                              'Pengukuran nadi dengan kamera dan flash',
                              style: AppTypography.titleMedium.copyWith(
                                color: AppColors.navy800,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            Text(
                              'Sesi 20 detik, termasuk 4 detik stabilisasi cahaya.',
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

                  if ((isRunning || isPreparing) && widget.autoStartCamera)
                    Center(
                      child: Column(
                        children: [
                          PpgCameraPreview(
                            controller: isRunning
                                ? _cameraSession.camera
                                : null,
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

                  PpgWaveform(
                    samples: _result?.waveformSamples.isNotEmpty == true
                        ? _result!.waveformSamples
                        : _liveWaveform,
                    repaint: isRunning ? _waveformRevision : null,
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
                    onPressed: (isRunning || isPreparing)
                        ? null
                        : _startMeasurement,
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
                      isPreparing
                          ? 'Menyiapkan kamera…'
                          : isRunning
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
                    style: AppTypography.caption.copyWith(
                      color: AppColors.rose600,
                    ),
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
                        final savedId =
                            widget.appState.latestHeartRate?.id ?? '';
                        if (savedId.isEmpty) return const SizedBox.shrink();
                        return Padding(
                          padding: const EdgeInsets.only(top: 10),
                          child: SaveToSoapButton(
                            onSaved: widget.appState.linkSoapRecordToJourney,
                            secondary: true,
                            sources: SoapSources(
                              measurementRecordIds: [savedId],
                            ),
                            onOpenRecord: (id) => openSavedSoapInApp(
                              context,
                              widget.appState,
                              id,
                            ),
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
