// Pure-Dart mathematical helpers for non-diagnostic motor & balance screening.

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
  final double maxRadialErrorPx;
  final int durationMs;
  final double meanSpeedPxPerSec;

  const SpiralSummary({
    required this.meanRadialErrorPx,
    required this.maxRadialErrorPx,
    required this.durationMs,
    required this.meanSpeedPxPerSec,
  });
}

/// Evaluates an Archimedes spiral drawing centered at ([centerX], [centerY])
/// with expected radial growth [bPerRadian] (`r = a + b * theta`).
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
      maxRadialErrorPx: 0,
      durationMs: 0,
      meanSpeedPxPerSec: 0,
    );
  }

  double prevAngle = atan2(points.first.y - centerY, points.first.x - centerX);
  double unwrappedTheta = prevAngle;
  double sumErr = 0;
  double maxErr = 0;
  double totalPath = 0;

  for (var i = 0; i < points.length; i++) {
    final p = points[i];
    final dx = p.x - centerX;
    final dy = p.y - centerY;
    final rActual = sqrt(dx * dx + dy * dy);
    final rawAngle = atan2(dy, dx);

    if (i > 0) {
      var delta = rawAngle - prevAngle;
      while (delta > pi) {
        delta -= 2 * pi;
      }
      while (delta < -pi) {
        delta += 2 * pi;
      }
      unwrappedTheta += delta;
      prevAngle = rawAngle;

      final segDx = p.x - points[i - 1].x;
      final segDy = p.y - points[i - 1].y;
      totalPath += sqrt(segDx * segDx + segDy * segDy);
    }

    final thetaFromZero = max(0.0, unwrappedTheta.abs());
    final rIdeal = aStartRadius + bPerRadian * thetaFromZero;
    final err = (rActual - rIdeal).abs();
    sumErr += err;
    if (err > maxErr) maxErr = err;
  }

  final durationMs = max(
    1,
    points.last.timestampMs - points.first.timestampMs,
  );
  final meanSpeed = totalPath / (durationMs / 1000.0);

  return SpiralSummary(
    meanRadialErrorPx: double.parse((sumErr / points.length).toStringAsFixed(2)),
    maxRadialErrorPx: double.parse(maxErr.toStringAsFixed(2)),
    durationMs: durationMs,
    meanSpeedPxPerSec: double.parse(meanSpeed.toStringAsFixed(1)),
  );
}

class TappingSummary {
  final int totalTaps;
  final double meanItiMs;
  final double itiCvPct;
  final double fatigueRatio;

  const TappingSummary({
    required this.totalTaps,
    required this.meanItiMs,
    required this.itiCvPct,
    required this.fatigueRatio,
  });
}

TappingSummary analyzeFingerTapping(List<int> tapTimestampsMs) {
  final count = tapTimestampsMs.length;
  if (count < 2) {
    return TappingSummary(
      totalTaps: count,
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
      meanItiMs: 0,
      itiCvPct: 0,
      fatigueRatio: 1.0,
    );
  }

  final mean = itis.reduce((a, b) => a + b) / itis.length;
  final variance = itis
          .map((x) => (x - mean) * (x - mean))
          .reduce((a, b) => a + b) /
      itis.length;
  final std = sqrt(variance);
  final cvPct = mean > 0 ? (std / mean) * 100.0 : 0.0;

  double fatigueRatio = 1.0;
  if (itis.length >= 4) {
    final half = itis.length ~/ 2;
    final firstMean = itis.take(half).reduce((a, b) => a + b) / half;
    final secondList = itis.skip(half).toList();
    final secondMean =
        secondList.reduce((a, b) => a + b) / secondList.length;
    if (firstMean > 0) {
      fatigueRatio = secondMean / firstMean;
    }
  }

  return TappingSummary(
    totalTaps: count,
    meanItiMs: double.parse(mean.toStringAsFixed(1)),
    itiCvPct: double.parse(cvPct.toStringAsFixed(1)),
    fatigueRatio: double.parse(fatigueRatio.toStringAsFixed(2)),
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
