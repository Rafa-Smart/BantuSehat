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
  final double bandPower4To12Ratio;
  final double? gyroRmsRadPerSec;
  final double meanSampleHz;
  final double sampleJitterRatio;
  final int sampleCount;
  final List<({double freqHz, double power})> spectrumBins;

  const TremorAnalysis({
    required this.valid,
    this.rejectionReason,
    required this.rmsAcceleration,
    required this.dominantFrequencyHz,
    this.bandPower4To12Ratio = 0,
    this.gyroRmsRadPerSec,
    required this.meanSampleHz,
    required this.sampleJitterRatio,
    required this.sampleCount,
    this.spectrumBins = const [],
  });
}

/// Deterministic technical summaries for an exploratory hand-motion capture.
/// These features are not a tremor diagnosis or clinical classification.
abstract final class TremorSignalProcessor {
  static const int minSamples = 300;
  static const int maxSamples = 5000;
  static const double minSampleHz = 25;
  static const double maxJitterRatio = 0.35;

  static TremorAnalysis analyze(
    List<TremorSample> samples, {
    List<TremorSample>? gyroSamples,
  }) {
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

    final centeredAxes = _centerAxes(samples);
    final dominantAxis = centeredAxes.reduce(
      (a, b) => _variance(a) >= _variance(b) ? a : b,
    );
    final rms = _rmsFromCentered(centeredAxes, samples.length);
    final spectral = _spectralSummary(dominantAxis, sampleHz);
    if (!rms.isFinite || !spectral.dominantHz.isFinite) {
      return _reject(samples.length, 'Sinyal sensor tidak dapat diringkas.');
    }

    double? gyroRms;
    if (gyroSamples != null && gyroSamples.length >= 60) {
      final centeredGyro = _centerAxes(gyroSamples);
      final gRms = _rmsFromCentered(centeredGyro, gyroSamples.length);
      if (gRms.isFinite) gyroRms = gRms;
    }

    return TremorAnalysis(
      valid: true,
      rmsAcceleration: rms,
      dominantFrequencyHz: spectral.dominantHz,
      bandPower4To12Ratio: spectral.bandPowerRatio,
      gyroRmsRadPerSec: gyroRms,
      meanSampleHz: sampleHz,
      sampleJitterRatio: jitter,
      sampleCount: samples.length,
      spectrumBins: spectral.bins,
    );
  }

  static List<List<double>> _centerAxes(List<TremorSample> samples) {
    final axes = [
      samples.map((s) => s.x).toList(growable: false),
      samples.map((s) => s.y).toList(growable: false),
      samples.map((s) => s.z).toList(growable: false),
    ];
    return axes.map(_center).toList(growable: false);
  }

  static double _rmsFromCentered(List<List<double>> centeredAxes, int count) {
    final vectorMeanSquare =
        List<double>.generate(count, (i) {
          return centeredAxes.fold<double>(
                0,
                (sum, axis) => sum + axis[i] * axis[i],
              ) /
              3;
        }, growable: false).reduce((a, b) => a + b) /
        count;
    return math.sqrt(vectorMeanSquare);
  }

  static List<double> _center(List<double> values) {
    final mean = values.reduce((a, b) => a + b) / values.length;
    return values.map((value) => value - mean).toList(growable: false);
  }

  static double _variance(List<double> values) =>
      values.fold<double>(0, (sum, value) => sum + value * value) /
      values.length;

  static ({
    double dominantHz,
    double bandPowerRatio,
    List<({double freqHz, double power})> bins,
  })
  _spectralSummary(List<double> signal, double sampleHz) {
    final n = signal.length;
    final minAllBin = math.max(1, (1 * n / sampleHz).ceil());
    final maxAllBin = math.min(n ~/ 2, (20 * n / sampleHz).floor());
    final minTremorBin = math.max(1, (3 * n / sampleHz).ceil());
    final maxTremorBin = math.min(n ~/ 2, (12 * n / sampleHz).floor());
    if (maxTremorBin < minTremorBin) {
      return (dominantHz: 0, bandPowerRatio: 0, bins: const []);
    }

    // Apply Hann window to minimize spectral leakage across frequency bins.
    final windowed = List<double>.generate(n, (i) {
      final w = 0.5 * (1.0 - math.cos(2 * math.pi * i / (n - 1)));
      return signal[i] * w;
    }, growable: false);

    var bestPower = -1.0;
    var bestFrequency = 0.0;
    var totalPower = 0.0;
    var band4To12Power = 0.0;
    final spectrum = <({double freqHz, double power})>[];

    for (var bin = minAllBin; bin <= maxAllBin; bin++) {
      var real = 0.0;
      var imaginary = 0.0;
      for (var i = 0; i < n; i++) {
        final angle = 2 * math.pi * bin * i / n;
        real += windowed[i] * math.cos(angle);
        imaginary -= windowed[i] * math.sin(angle);
      }
      final power = real * real + imaginary * imaginary;
      totalPower += power;
      final freq = bin * sampleHz / n;
      if (freq <= 15.0) {
        spectrum.add((freqHz: freq, power: power));
      }
      if (freq >= 4.0 && freq <= 12.0) {
        band4To12Power += power;
      }
      if (bin >= minTremorBin && bin <= maxTremorBin && power > bestPower) {
        bestPower = power;
        bestFrequency = freq;
      }
    }
    final ratio = totalPower > 0
        ? (band4To12Power / totalPower).clamp(0.0, 1.0)
        : 0.0;
    return (dominantHz: bestFrequency, bandPowerRatio: ratio, bins: spectrum);
  }

  static TremorAnalysis _reject(int sampleCount, String reason) =>
      TremorAnalysis(
        valid: false,
        rejectionReason: reason,
        rmsAcceleration: 0,
        dominantFrequencyHz: 0,
        bandPower4To12Ratio: 0,
        meanSampleHz: 0,
        sampleJitterRatio: 1,
        sampleCount: sampleCount,
      );
}
