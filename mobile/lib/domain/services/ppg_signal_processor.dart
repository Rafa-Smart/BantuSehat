import 'dart:math' as math;
import 'dart:typed_data';

import '../entities/heart_rate_entity.dart';

class PpgAnalysisOutput {
  final bool isValid;
  final int? bpm;
  final PpgSignalQuality quality;
  final double confidenceScore;
  final List<double> filteredWaveform;
  final String? rejectionReason;

  const PpgAnalysisOutput({
    required this.isValid,
    this.bpm,
    required this.quality,
    required this.confidenceScore,
    this.filteredWaveform = const [],
    this.rejectionReason,
  });
}

/// Pure-Dart DSP pipeline for fingertip Contact PPG heart rate estimation.
/// No Flutter UI or camera plugin dependencies so it is 100% unit-testable.
class PpgSignalProcessor {
  static const int minBpm = 42;
  static const int maxBpm = 210;
  static const int minRrIntervalMs = 285; // ~210 BPM
  static const int maxRrIntervalMs = 1450; // ~41 BPM
  static const double minAcceptableSqi = 0.50;

  /// Evaluates whether a fingertip covers the rear camera + flash LED.
  /// Under torch illumination through skin/capillaries, red channel is bright
  /// and dominates green/blue channels.
  static HeartRateFrameStats evaluateRgbStats({
    required double redAvg,
    required double greenAvg,
    required double blueAvg,
  }) {
    final detected =
        redAvg >= 110.0 &&
        redAvg > greenAvg * 1.25 &&
        redAvg > blueAvg * 1.35;
    return HeartRateFrameStats(
      redAverage: redAvg,
      greenAverage: greenAvg,
      blueAverage: blueAvg,
      fingerDetected: detected,
    );
  }

  /// Extracts center-ROI average R/G/B from Android YUV420 planes using ITU-R BT.601.
  static HeartRateFrameStats extractStatsFromYuv420({
    required int width,
    required int height,
    required Uint8List yBytes,
    required Uint8List uBytes,
    required Uint8List vBytes,
    required int yRowStride,
    required int uvRowStride,
    required int uvPixelStride,
  }) {
    if (width <= 0 || height <= 0 || yBytes.isEmpty) {
      return const HeartRateFrameStats(
        redAverage: 0,
        greenAverage: 0,
        blueAverage: 0,
        fingerDetected: false,
      );
    }

    final startX = (width * 0.25).floor();
    final endX = (width * 0.75).ceil().clamp(1, width);
    final startY = (height * 0.25).floor();
    final endY = (height * 0.75).ceil().clamp(1, height);
    const step = 4;

    var rSum = 0.0;
    var gSum = 0.0;
    var bSum = 0.0;
    var count = 0;

    for (var y = startY; y < endY; y += step) {
      for (var x = startX; x < endX; x += step) {
        final yIndex = y * yRowStride + x;
        final uvIndex = (y >> 1) * uvRowStride + (x >> 1) * uvPixelStride;
        if (yIndex >= yBytes.length ||
            uvIndex >= uBytes.length ||
            uvIndex >= vBytes.length) {
          continue;
        }
        final yp = yBytes[yIndex].toDouble();
        final up = uBytes[uvIndex].toDouble() - 128.0;
        final vp = vBytes[uvIndex].toDouble() - 128.0;

        final r = (yp + 1.402 * vp).clamp(0.0, 255.0);
        final g = (yp - 0.344136 * up - 0.714136 * vp).clamp(0.0, 255.0);
        final b = (yp + 1.772 * up).clamp(0.0, 255.0);

        rSum += r;
        gSum += g;
        bSum += b;
        count++;
      }
    }

    if (count == 0) {
      return const HeartRateFrameStats(
        redAverage: 0,
        greenAverage: 0,
        blueAverage: 0,
        fingerDetected: false,
      );
    }

    return evaluateRgbStats(
      redAvg: rSum / count,
      greenAvg: gSum / count,
      blueAvg: bSum / count,
    );
  }

  /// Extracts center-ROI average R/G/B from BGRA8888 (iOS/macOS).
  static HeartRateFrameStats extractStatsFromBgra8888({
    required int width,
    required int height,
    required Uint8List bytes,
    required int bytesPerRow,
  }) {
    if (width <= 0 || height <= 0 || bytes.isEmpty) {
      return const HeartRateFrameStats(
        redAverage: 0,
        greenAverage: 0,
        blueAverage: 0,
        fingerDetected: false,
      );
    }

    final startX = (width * 0.25).floor();
    final endX = (width * 0.75).ceil().clamp(1, width);
    final startY = (height * 0.25).floor();
    final endY = (height * 0.75).ceil().clamp(1, height);
    const step = 4;

    var rSum = 0.0;
    var gSum = 0.0;
    var bSum = 0.0;
    var count = 0;

    for (var y = startY; y < endY; y += step) {
      for (var x = startX; x < endX; x += step) {
        final idx = y * bytesPerRow + x * 4;
        if (idx + 2 >= bytes.length) continue;
        bSum += bytes[idx];
        gSum += bytes[idx + 1];
        rSum += bytes[idx + 2];
        count++;
      }
    }

    if (count == 0) {
      return const HeartRateFrameStats(
        redAverage: 0,
        greenAverage: 0,
        blueAverage: 0,
        fingerDetected: false,
      );
    }

    return evaluateRgbStats(
      redAvg: rSum / count,
      greenAvg: gSum / count,
      blueAvg: bSum / count,
    );
  }

  /// Filters raw red-channel samples and estimates BPM + Signal Quality Index (SQI).
  static PpgAnalysisOutput analyzeSamples(List<HeartRateSample> samples) {
    if (samples.length < 120) {
      return const PpgAnalysisOutput(
        isValid: false,
        quality: PpgSignalQuality.poor,
        confidenceScore: 0.0,
        rejectionReason:
            'Sampel terlalu sedikit. Tahan jari selama minimal 15 detik.',
      );
    }

    final durationMs =
        samples.last.timestampMs - samples.first.timestampMs;
    if (durationMs < 5000) {
      return const PpgAnalysisOutput(
        isValid: false,
        quality: PpgSignalQuality.poor,
        confidenceScore: 0.0,
        rejectionReason: 'Durasi perekaman terlalu singkat.',
      );
    }

    final avgDtMs = durationMs / (samples.length - 1);
    final fs = avgDtMs > 0 ? 1000.0 / avgDtMs : 30.0;

    // 1. Detrend using ~0.9s moving average window (removes baseline drift)
    final detrendWindow = math.max(5, (fs * 0.9).round());
    final detrended = _subtractMovingAverage(
      samples.map((s) => s.redIntensity).toList(growable: false),
      detrendWindow,
    );

    // 2. Smooth high-frequency noise (~0.18s window -> ~3.5 Hz low-pass)
    final smoothWindow = math.max(2, (fs * 0.16).round());
    final filtered = _movingAverage(detrended, smoothWindow);

    // 3. Check signal amplitude / variance (flat signal means no pulse)
    final stdDev = _stdDev(filtered);
    if (stdDev < 0.03) {
      return PpgAnalysisOutput(
        isValid: false,
        quality: PpgSignalQuality.poor,
        confidenceScore: 0.1,
        filteredWaveform: filtered,
        rejectionReason:
            'Denyut tidak terbaca. Pastikan jari menutupi kamera & flash tanpa menekan terlalu keras.',
      );
    }

    // 4. Adaptive peak detection
    final threshold = stdDev * 0.35;
    final peakIndices = <int>[];
    var lastPeakTs = -minRrIntervalMs;

    for (var i = 2; i < filtered.length - 2; i++) {
      final val = filtered[i];
      if (val > threshold &&
          val >= filtered[i - 1] &&
          val >= filtered[i - 2] &&
          val > filtered[i + 1] &&
          val > filtered[i + 2]) {
        final ts = samples[i].timestampMs;
        if (ts - lastPeakTs >= minRrIntervalMs) {
          peakIndices.add(i);
          lastPeakTs = ts;
        } else if (peakIndices.isNotEmpty &&
            val > filtered[peakIndices.last]) {
          // Replace previous closer peak with taller peak
          peakIndices[peakIndices.length - 1] = i;
          lastPeakTs = ts;
        }
      }
    }

    if (peakIndices.length < 4) {
      return PpgAnalysisOutput(
        isValid: false,
        quality: PpgSignalQuality.poor,
        confidenceScore: 0.2,
        filteredWaveform: filtered,
        rejectionReason:
            'Sinyal terlalu berisik atau jari bergeser. Ulangi dengan tangan lebih tenang.',
      );
    }

    // 5. Compute RR intervals and reject physiological/motion outliers
    final rrIntervals = <int>[];
    for (var i = 1; i < peakIndices.length; i++) {
      final dt =
          samples[peakIndices[i]].timestampMs -
          samples[peakIndices[i - 1]].timestampMs;
      if (dt >= minRrIntervalMs && dt <= maxRrIntervalMs) {
        rrIntervals.add(dt);
      }
    }

    if (rrIntervals.length < 3) {
      return PpgAnalysisOutput(
        isValid: false,
        quality: PpgSignalQuality.poor,
        confidenceScore: 0.25,
        filteredWaveform: filtered,
        rejectionReason:
            'Interval detak tidak konsisten. Jaga jari tetap diam di atas lensa.',
      );
    }

    final sortedRr = List<int>.from(rrIntervals)..sort();
    final medianRr = sortedRr[sortedRr.length ~/ 2].toDouble();

    final cleanRr = rrIntervals
        .where((dt) => (dt - medianRr).abs() <= medianRr * 0.28)
        .toList(growable: false);

    if (cleanRr.length < 3) {
      return PpgAnalysisOutput(
        isValid: false,
        quality: PpgSignalQuality.poor,
        confidenceScore: 0.3,
        filteredWaveform: filtered,
        rejectionReason:
            'Banyak gangguan gerakan (motion artifact). Coba ulangi pengukuran.',
      );
    }

    final cleanAvgRr =
        cleanRr.reduce((a, b) => a + b) / cleanRr.length.toDouble();
    final bpm = (60000.0 / cleanAvgRr).round();
    // Never clamp: reporting 42 bpm for a real 35 bpm hides a clinically relevant value.
    if (bpm < minBpm || bpm > maxBpm) {
      return PpgAnalysisOutput(
        isValid: false,
        quality: PpgSignalQuality.poor,
        confidenceScore: 0.3,
        filteredWaveform: filtered,
        rejectionReason:
            'Hasil $bpm bpm di luar rentang yang dapat diukur kamera ($minBpm–$maxBpm). Ulangi dengan jari diam; bila angka tetap sama dan Anda merasa tidak sehat, periksa nadi manual atau ke tenaga kesehatan.',
      );
    }

    // 6. Signal Quality Index (SQI): consistency of clean RR + retained ratio + periodicity
    final retentionRatio = cleanRr.length / rrIntervals.length;
    final rrMean = cleanAvgRr;
    final rrVariance =
        cleanRr
            .map((dt) => math.pow(dt - rrMean, 2))
            .reduce((a, b) => a + b) /
        cleanRr.length;
    final rrCv = math.sqrt(rrVariance) / rrMean; // coefficient of variation
    final stabilityScore = (1.0 - (rrCv * 2.5)).clamp(0.0, 1.0);
    final lagSamples = math.max(1, (cleanAvgRr / avgDtMs).round());
    final periodicityScore = _normalizedAutocorrelation(
      filtered,
      lagSamples,
    ).clamp(0.0, 1.0);
    final sqi =
        (retentionRatio * 0.30 +
                stabilityScore * 0.35 +
                periodicityScore * 0.35)
            .clamp(0.0, 1.0);

    final quality = sqi >= 0.75
        ? PpgSignalQuality.good
        : (sqi >= 0.62 ? PpgSignalQuality.fair : PpgSignalQuality.poor);

    if (sqi < 0.62 || periodicityScore < 0.30) {
      return PpgAnalysisOutput(
        isValid: false,
        quality: quality,
        confidenceScore: sqi,
        filteredWaveform: filtered,
        rejectionReason:
            'Kualitas sinyal belum mencukupi (${(sqi * 100).round()}%). Pastikan posisi jari stabil dan tidak terlalu menekan.',
      );
    }

    return PpgAnalysisOutput(
      isValid: true,
      bpm: bpm,
      quality: quality,
      confidenceScore: sqi,
      filteredWaveform: filtered,
    );
  }

  static double _normalizedAutocorrelation(List<double> signal, int lag) {
    if (lag <= 0 || lag >= signal.length - 1) return 0.0;
    var num = 0.0;
    var denA = 0.0;
    var denB = 0.0;
    final n = signal.length - lag;
    for (var i = 0; i < n; i++) {
      final a = signal[i];
      final b = signal[i + lag];
      num += a * b;
      denA += a * a;
      denB += b * b;
    }
    final den = math.sqrt(denA * denB);
    return den > 0 ? (num / den) : 0.0;
  }

  static List<double> _subtractMovingAverage(List<double> input, int window) {
    final ma = _movingAverage(input, window);
    return List<double>.generate(
      input.length,
      (i) => input[i] - ma[i],
      growable: false,
    );
  }

  static List<double> _movingAverage(List<double> input, int window) {
    if (input.isEmpty) return const [];
    final half = window ~/ 2;
    final out = List<double>.filled(input.length, 0.0);
    for (var i = 0; i < input.length; i++) {
      final start = math.max(0, i - half);
      final end = math.min(input.length - 1, i + half);
      var sum = 0.0;
      for (var j = start; j <= end; j++) {
        sum += input[j];
      }
      out[i] = sum / (end - start + 1);
    }
    return out;
  }

  static double _stdDev(List<double> values) {
    if (values.isEmpty) return 0.0;
    final mean = values.reduce((a, b) => a + b) / values.length;
    final variance =
        values.map((v) => math.pow(v - mean, 2)).reduce((a, b) => a + b) /
        values.length;
    return math.sqrt(variance);
  }
}
