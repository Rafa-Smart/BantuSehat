// Pure-Dart mathematical helpers for non-diagnostic motor & balance screening.
// Upgrades: closest-curve spiral error + FFT tremor frequency (3-12 Hz) + speed CV,
// MDS-UPDRS-inspired 10s finger tapping fatigue slope + freezing count + 5-bin tempo,
// and 2D posturography (AP/ML RMS, sway path length, 95% confidence ellipse area).

import 'dart:math';

class SpiralPoint {
  final double x;
  final double y;
  final int timestampMs;

  const SpiralPoint({
    required this.x,
    required this.y,
    required this.timestampMs,
  });
}

class SpiralSummary {
  final double meanRadialErrorPx;
  final double rmsRadialErrorPx;
  final double maxRadialErrorPx;
  final int durationMs;
  final double meanSpeedPxPerSec;
  final double speedCvPct;
  final double dominantTremorHz;
  final double tremorBandRatio;
  final List<double> pointErrorsPx;

  const SpiralSummary({
    required this.meanRadialErrorPx,
    this.rmsRadialErrorPx = 0,
    required this.maxRadialErrorPx,
    required this.durationMs,
    required this.meanSpeedPxPerSec,
    this.speedCvPct = 0,
    this.dominantTremorHz = 0,
    this.tremorBandRatio = 0,
    this.pointErrorsPx = const [],
  });
}

/// Evaluates an Archimedes spiral drawing (`r = a + b * theta`, `theta >= 0`) centered
/// at ([centerX], [centerY]) using closest-turn radial projection and uniform-resampled
/// Hann-windowed DFT for 3–12 Hz kinetic tremor estimation.
SpiralSummary analyzeArchimedesSpiral({
  required List<SpiralPoint> points,
  required double centerX,
  required double centerY,
  double aStartRadius = 8.0,
  double bPerRadian = 6.0,
}) {
  if (points.length < 2) {
    return const SpiralSummary(
      meanRadialErrorPx: 0,
      rmsRadialErrorPx: 0,
      maxRadialErrorPx: 0,
      durationMs: 0,
      meanSpeedPxPerSec: 0,
    );
  }

  final signedDeviations = <double>[];
  final absErrors = <double>[];
  final segSpeeds = <double>[];
  double sumErr = 0;
  double sumSqErr = 0;
  double maxErr = 0;
  double totalPath = 0;

  for (var i = 0; i < points.length; i++) {
    final p = points[i];
    final dx = p.x - centerX;
    final dy = p.y - centerY;
    final rActual = sqrt(dx * dx + dy * dy);
    var anglePos = atan2(dy, dx);
    if (anglePos < 0) anglePos += 2 * pi;

    // Project onto the closest spiral turn k in [0..2] matching the 3-turn visual guide.
    double bestSignedErr = double.infinity;
    for (var k = 0; k <= 2; k++) {
      final thetaCandidate = anglePos + 2 * pi * k;
      final rIdeal = aStartRadius + bPerRadian * thetaCandidate;
      final signed = rActual - rIdeal;
      if (signed.abs() < bestSignedErr.abs()) {
        bestSignedErr = signed;
      }
    }
    final err = bestSignedErr.abs();
    signedDeviations.add(bestSignedErr);
    absErrors.add(err);
    sumErr += err;
    sumSqErr += err * err;
    if (err > maxErr) maxErr = err;

    if (i > 0) {
      final segDx = p.x - points[i - 1].x;
      final segDy = p.y - points[i - 1].y;
      final dist = sqrt(segDx * segDx + segDy * segDy);
      totalPath += dist;
      final dtSec = (p.timestampMs - points[i - 1].timestampMs) / 1000.0;
      if (dtSec > 0.002) {
        segSpeeds.add(dist / dtSec);
      }
    }
  }

  final durationMs = max(1, points.last.timestampMs - points.first.timestampMs);
  final meanSpeed = totalPath / (durationMs / 1000.0);

  double speedCvPct = 0;
  if (segSpeeds.length >= 4) {
    final sMean = segSpeeds.reduce((a, b) => a + b) / segSpeeds.length;
    if (sMean > 0.1) {
      final sVar =
          segSpeeds
              .map((v) => (v - sMean) * (v - sMean))
              .reduce((a, b) => a + b) /
          segSpeeds.length;
      speedCvPct = (sqrt(sVar) / sMean) * 100.0;
    }
  }

  // Uniform resampling at 40 Hz for spectral tremor peak detection (3-12 Hz)
  final spectral = _computeSpiralTremorSpectrum(
    points,
    signedDeviations,
    durationMs,
  );

  return SpiralSummary(
    meanRadialErrorPx: double.parse(
      (sumErr / points.length).toStringAsFixed(2),
    ),
    rmsRadialErrorPx: double.parse(
      sqrt(sumSqErr / points.length).toStringAsFixed(2),
    ),
    maxRadialErrorPx: double.parse(maxErr.toStringAsFixed(2)),
    durationMs: durationMs,
    meanSpeedPxPerSec: double.parse(meanSpeed.toStringAsFixed(1)),
    speedCvPct: double.parse(speedCvPct.toStringAsFixed(1)),
    dominantTremorHz: double.parse(spectral.peakHz.toStringAsFixed(1)),
    tremorBandRatio: double.parse(spectral.bandRatio.toStringAsFixed(2)),
    pointErrorsPx: absErrors,
  );
}

({double peakHz, double bandRatio}) _computeSpiralTremorSpectrum(
  List<SpiralPoint> points,
  List<double> deviations,
  int durationMs,
) {
  if (points.length < 24 || durationMs < 1200) {
    return (peakHz: 0.0, bandRatio: 0.0);
  }
  const sampleHz = 40.0;
  final n = min(256, max(32, ((durationMs / 1000.0) * sampleHz).round()));
  final t0 = points.first.timestampMs;
  final uniform = List<double>.filled(n, 0.0);
  var srcIdx = 0;

  for (var i = 0; i < n; i++) {
    final targetT = t0 + (i * durationMs) / (n - 1);
    while (srcIdx + 1 < points.length &&
        points[srcIdx + 1].timestampMs < targetT) {
      srcIdx++;
    }
    if (srcIdx + 1 >= points.length) {
      uniform[i] = deviations.last;
    } else {
      final p0 = points[srcIdx];
      final p1 = points[srcIdx + 1];
      final span = max(1, p1.timestampMs - p0.timestampMs);
      final frac = ((targetT - p0.timestampMs) / span).clamp(0.0, 1.0);
      uniform[i] =
          deviations[srcIdx] +
          frac * (deviations[srcIdx + 1] - deviations[srcIdx]);
    }
  }

  final mean = uniform.reduce((a, b) => a + b) / n;
  final windowed = List<double>.generate(n, (i) {
    final hann = 0.5 * (1.0 - cos(2 * pi * i / (n - 1)));
    return (uniform[i] - mean) * hann;
  });

  final effectiveSampleHz = (n - 1) / max(0.5, durationMs / 1000.0);
  final minBin = max(1, (1.0 * n / effectiveSampleHz).ceil());
  final maxBin = min(n ~/ 2, (15.0 * n / effectiveSampleHz).floor());
  var totalPower = 0.0;
  var tremorBandPower = 0.0;
  var bestPower = -1.0;
  var bestHz = 0.0;

  for (var bin = minBin; bin <= maxBin; bin++) {
    var re = 0.0;
    var im = 0.0;
    for (var i = 0; i < n; i++) {
      final angle = 2 * pi * bin * i / n;
      re += windowed[i] * cos(angle);
      im -= windowed[i] * sin(angle);
    }
    final power = re * re + im * im;
    final freq = bin * effectiveSampleHz / n;
    totalPower += power;
    if (freq >= 3.0 && freq <= 12.0) {
      tremorBandPower += power;
      if (power > bestPower) {
        bestPower = power;
        bestHz = freq;
      }
    }
  }
  final ratio = totalPower > 0
      ? (tremorBandPower / totalPower).clamp(0.0, 1.0)
      : 0.0;
  return (peakHz: bestHz, bandRatio: ratio);
}

class TappingSummary {
  final int totalTaps;
  final double frequencyHz;
  final double meanItiMs;
  final double itiCvPct;
  final double fatigueRatio;
  final double fatigueSlopePerBin; // negative = slowing down across 5x2s bins
  final int hesitationCount; // pauses > 2x median ITI
  final List<int> binCounts5; // 5 two-second buckets over 10s

  const TappingSummary({
    required this.totalTaps,
    this.frequencyHz = 0,
    required this.meanItiMs,
    required this.itiCvPct,
    required this.fatigueRatio,
    this.fatigueSlopePerBin = 0,
    this.hesitationCount = 0,
    this.binCounts5 = const [0, 0, 0, 0, 0],
  });
}

TappingSummary analyzeFingerTapping(
  List<int> tapTimestampsMs, {
  int durationSec = 10,
}) {
  final count = tapTimestampsMs.length;
  if (count < 2) {
    return TappingSummary(
      totalTaps: count,
      frequencyHz: double.parse(
        (count / max(1, durationSec)).toStringAsFixed(2),
      ),
      meanItiMs: 0,
      itiCvPct: 0,
      fatigueRatio: 1.0,
    );
  }

  final itis = <double>[];
  for (var i = 1; i < count; i++) {
    final diff = (tapTimestampsMs[i] - tapTimestampsMs[i - 1]).toDouble();
    if (diff > 0) itis.add(diff);
  }

  if (itis.isEmpty) {
    return TappingSummary(
      totalTaps: count,
      frequencyHz: double.parse(
        (count / max(1, durationSec)).toStringAsFixed(2),
      ),
      meanItiMs: 0,
      itiCvPct: 0,
      fatigueRatio: 1.0,
    );
  }

  final mean = itis.reduce((a, b) => a + b) / itis.length;
  final variance =
      itis.map((x) => (x - mean) * (x - mean)).reduce((a, b) => a + b) /
      itis.length;
  final std = sqrt(variance);
  final cvPct = mean > 0 ? (std / mean) * 100.0 : 0.0;

  final sortedIti = List<double>.from(itis)..sort();
  final medianIti = sortedIti[sortedIti.length ~/ 2];
  final hesitations = itis.where((d) => d > medianIti * 2.0 && d >= 350).length;

  double fatigueRatio = 1.0;
  if (itis.length >= 4) {
    final half = itis.length ~/ 2;
    final firstMean = itis.take(half).reduce((a, b) => a + b) / half;
    final secondList = itis.skip(half).toList();
    final secondMean = secondList.reduce((a, b) => a + b) / secondList.length;
    if (firstMean > 0) {
      fatigueRatio = secondMean / firstMean;
    }
  }

  // 5 equal time bins across the capture span (default 2s each over 10s)
  final bins = List<int>.filled(5, 0);
  final startMs = tapTimestampsMs.first;
  final binWidthMs = max(400, (durationSec * 1000) ~/ 5);
  for (final ts in tapTimestampsMs) {
    final idx = ((ts - startMs) ~/ binWidthMs).clamp(0, 4);
    bins[idx]++;
  }
  // Linear regression slope across bins x=[0,1,2,3,4], meanX = 2.0, sum((x-2)^2)=10
  final meanBin = bins.reduce((a, b) => a + b) / 5.0;
  var cov = 0.0;
  for (var i = 0; i < 5; i++) {
    cov += (i - 2.0) * (bins[i] - meanBin);
  }
  final slope = cov / 10.0;

  return TappingSummary(
    totalTaps: count,
    frequencyHz: double.parse((count / max(1, durationSec)).toStringAsFixed(2)),
    meanItiMs: double.parse(mean.toStringAsFixed(1)),
    itiCvPct: double.parse(cvPct.toStringAsFixed(1)),
    fatigueRatio: double.parse(fatigueRatio.toStringAsFixed(2)),
    fatigueSlopePerBin: double.parse(slope.toStringAsFixed(2)),
    hesitationCount: hesitations,
    binCounts5: bins,
  );
}

double computeAsymmetryPct(double rightValue, double leftValue) {
  final denom = max(rightValue.abs(), leftValue.abs());
  if (denom <= 0.0001) return 0.0;
  return double.parse(
    (((rightValue - leftValue).abs() / denom) * 100.0).toStringAsFixed(1),
  );
}

double computeAxisRms(List<double> samples) {
  if (samples.isEmpty) return 0;
  final mean = samples.reduce((a, b) => a + b) / samples.length;
  final sumSq = samples
      .map((v) => (v - mean) * (v - mean))
      .reduce((a, b) => a + b);
  return double.parse(sqrt(sumSq / samples.length).toStringAsFixed(3));
}

double computeRombergSwayRatio({
  required double eyesOpenRms,
  required double eyesClosedRms,
}) {
  if (eyesOpenRms <= 0.001) return 1.0;
  return double.parse((eyesClosedRms / eyesOpenRms).toStringAsFixed(2));
}

class Posturography2DSummary {
  final double mlRms;
  final double apRms;
  final double combinedRms;
  final double swayPathLength;
  final double swayArea95;
  final double? gyroRms;

  const Posturography2DSummary({
    required this.mlRms,
    required this.apRms,
    required this.combinedRms,
    required this.swayPathLength,
    required this.swayArea95,
    this.gyroRms,
  });
}

/// Computes 2D postural sway parameters (ML RMS, AP RMS, total path excursion, and
/// 95% confidence ellipse area via chi-squared 5.991 * pi * sqrt(det(Cov))).
Posturography2DSummary analyzePosturography2D(
  List<({double ml, double ap})> samples, {
  double? gyroRms,
}) {
  if (samples.length < 3) {
    return Posturography2DSummary(
      mlRms: 0,
      apRms: 0,
      combinedRms: 0,
      swayPathLength: 0,
      swayArea95: 0,
      gyroRms: gyroRms,
    );
  }

  final meanMl =
      samples.map((s) => s.ml).reduce((a, b) => a + b) / samples.length;
  final meanAp =
      samples.map((s) => s.ap).reduce((a, b) => a + b) / samples.length;

  var varMl = 0.0;
  var varAp = 0.0;
  var covMlAp = 0.0;
  var pathLen = 0.0;

  for (var i = 0; i < samples.length; i++) {
    final x = samples[i].ml - meanMl;
    final y = samples[i].ap - meanAp;
    varMl += x * x;
    varAp += y * y;
    covMlAp += x * y;
    if (i > 0) {
      final dx = samples[i].ml - samples[i - 1].ml;
      final dy = samples[i].ap - samples[i - 1].ap;
      pathLen += sqrt(dx * dx + dy * dy);
    }
  }

  varMl /= samples.length;
  varAp /= samples.length;
  covMlAp /= samples.length;

  final mlRms = sqrt(varMl);
  final apRms = sqrt(varAp);
  final combined = sqrt((varMl + varAp) / 2.0);
  final det = max(0.0, varMl * varAp - covMlAp * covMlAp);
  // 95% bivariate confidence ellipse area = 5.991 * pi * sqrt(det(Cov))
  final area95 = 5.991 * pi * sqrt(det);

  return Posturography2DSummary(
    mlRms: double.parse(mlRms.toStringAsFixed(3)),
    apRms: double.parse(apRms.toStringAsFixed(3)),
    combinedRms: double.parse(combined.toStringAsFixed(3)),
    swayPathLength: double.parse(pathLen.toStringAsFixed(2)),
    swayArea95: double.parse(area95.toStringAsFixed(3)),
    gyroRms: gyroRms == null ? null : double.parse(gyroRms.toStringAsFixed(3)),
  );
}
