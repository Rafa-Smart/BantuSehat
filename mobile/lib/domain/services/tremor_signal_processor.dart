import 'dart:math' as math;

class TremorSample {
  final int timestampMicros;
  final double x;
  final double y;
  final double z;

  const TremorSample({
    required this.timestampMicros,
    required this.x,
    required this.y,
    required this.z,
  });
}

class TremorAnalysis {
  final bool valid;
  final String? rejectionReason;
  final double rmsAcceleration;
  final double dominantFrequencyHz;
  final double meanSampleHz;
  final double sampleJitterRatio;
  final int sampleCount;

  const TremorAnalysis({
    required this.valid,
    this.rejectionReason,
    required this.rmsAcceleration,
    required this.dominantFrequencyHz,
    required this.meanSampleHz,
    required this.sampleJitterRatio,
    required this.sampleCount,
  });
}

/// Deterministic technical summaries for an exploratory hand-motion capture.
/// These features are not a tremor diagnosis or clinical classification.
abstract final class TremorSignalProcessor {
  static const int minSamples = 300;
  static const int maxSamples = 5000;
  static const double minSampleHz = 25;
  static const double maxJitterRatio = 0.35;

  static TremorAnalysis analyze(List<TremorSample> samples) {
    if (samples.length < minSamples || samples.length > maxSamples) {
      return _reject(
        samples.length,
        'Sampel belum cukup untuk ringkasan yang stabil.',
      );
    }
    final durationMicros =
        samples.last.timestampMicros - samples.first.timestampMicros;
    if (durationMicros < 8000000) {
      return _reject(samples.length, 'Durasi pengukuran terlalu singkat.');
    }

    final intervals = <double>[];
    for (var i = 1; i < samples.length; i++) {
      final interval =
          (samples[i].timestampMicros - samples[i - 1].timestampMicros)
              .toDouble();
      if (interval <= 0) {
        return _reject(samples.length, 'Urutan waktu sensor tidak valid.');
      }
      intervals.add(interval);
    }
    final meanInterval = intervals.reduce((a, b) => a + b) / intervals.length;
    final intervalVariance =
        intervals
            .map((interval) => math.pow(interval - meanInterval, 2).toDouble())
            .reduce((a, b) => a + b) /
        intervals.length;
    final jitter = math.sqrt(intervalVariance) / meanInterval;
    final sampleHz = 1000000 / meanInterval;
    if (sampleHz < minSampleHz || jitter > maxJitterRatio) {
      return TremorAnalysis(
        valid: false,
        rejectionReason: sampleHz < minSampleHz
            ? 'Frekuensi pembacaan sensor terlalu rendah. Coba perangkat lain atau ulangi.'
            : 'Jarak antar sampel sensor tidak stabil. Ulangi dengan perangkat diam dan stabil.',
        rmsAcceleration: 0,
        dominantFrequencyHz: 0,
        meanSampleHz: sampleHz,
        sampleJitterRatio: jitter,
        sampleCount: samples.length,
      );
    }

    final axes = [
      samples.map((sample) => sample.x).toList(growable: false),
      samples.map((sample) => sample.y).toList(growable: false),
      samples.map((sample) => sample.z).toList(growable: false),
    ];
    final centeredAxes = axes.map(_center).toList(growable: false);
    final dominantAxis = centeredAxes.reduce(
      (a, b) => _variance(a) >= _variance(b) ? a : b,
    );
    final vectorMeanSquare =
        List<double>.generate(samples.length, (i) {
          return centeredAxes.fold<double>(
                0,
                (sum, axis) => sum + axis[i] * axis[i],
              ) /
              3;
        }, growable: false).reduce((a, b) => a + b) /
        samples.length;
    final rms = math.sqrt(vectorMeanSquare);
    final frequency = _dominantFrequency(dominantAxis, sampleHz);
    if (!rms.isFinite || !frequency.isFinite) {
      return _reject(samples.length, 'Sinyal sensor tidak dapat diringkas.');
    }

    return TremorAnalysis(
      valid: true,
      rmsAcceleration: rms,
      dominantFrequencyHz: frequency,
      meanSampleHz: sampleHz,
      sampleJitterRatio: jitter,
      sampleCount: samples.length,
    );
  }

  static List<double> _center(List<double> values) {
    final mean = values.reduce((a, b) => a + b) / values.length;
    return values.map((value) => value - mean).toList(growable: false);
  }

  static double _variance(List<double> values) =>
      values.fold<double>(0, (sum, value) => sum + value * value) /
      values.length;

  static double _dominantFrequency(List<double> signal, double sampleHz) {
    final n = signal.length;
    final minBin = math.max(1, (3 * n / sampleHz).ceil());
    final maxBin = math.min(n ~/ 2, (12 * n / sampleHz).floor());
    if (maxBin < minBin) return 0;
    var bestPower = -1.0;
    var bestFrequency = 0.0;
    for (var bin = minBin; bin <= maxBin; bin++) {
      var real = 0.0;
      var imaginary = 0.0;
      for (var i = 0; i < n; i++) {
        final angle = 2 * math.pi * bin * i / n;
        real += signal[i] * math.cos(angle);
        imaginary -= signal[i] * math.sin(angle);
      }
      final power = real * real + imaginary * imaginary;
      if (power > bestPower) {
        bestPower = power;
        bestFrequency = bin * sampleHz / n;
      }
    }
    return bestFrequency;
  }

  static TremorAnalysis _reject(int sampleCount, String reason) =>
      TremorAnalysis(
        valid: false,
        rejectionReason: reason,
        rmsAcceleration: 0,
        dominantFrequencyHz: 0,
        meanSampleHz: 0,
        sampleJitterRatio: 1,
        sampleCount: sampleCount,
      );
}
