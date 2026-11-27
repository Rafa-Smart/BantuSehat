import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/motor_assessment_service.dart';

void main() {
  test('analyzeArchimedesSpiral computes low radial error on ideal spiral', () {
    final points = <SpiralPoint>[];
    for (var i = 0; i <= 40; i++) {
      final theta = i * 0.15;
      final r = 8.0 + 6.0 * theta;
      points.add(
        SpiralPoint(
          x: 150 + r * cos(theta),
          y: 150 + r * sin(theta),
          timestampMs: i * 40,
        ),
      );
    }
    final summary = analyzeArchimedesSpiral(
      points: points,
      centerX: 150,
      centerY: 150,
    );
    expect(summary.meanRadialErrorPx, lessThan(2.0));
    expect(summary.durationMs, 1600);
  });

  test('analyzeFingerTapping computes ITI CV and fatigue ratio', () {
    final taps = [0, 200, 400, 600, 900, 1200, 1500];
    final summary = analyzeFingerTapping(taps);
    expect(summary.totalTaps, 7);
    expect(summary.meanItiMs, 250.0);
    expect(summary.fatigueRatio, greaterThan(1.2));
  });

  test('computeAxisRms and computeRombergSwayRatio compute balance metrics', () {
    final openRms = computeAxisRms([0.1, -0.1, 0.1, -0.1]);
    final closedRms = computeAxisRms([0.3, -0.3, 0.3, -0.3]);
    expect(openRms, closeTo(0.1, 0.01));
    expect(computeRombergSwayRatio(eyesOpenRms: openRms, eyesClosedRms: closedRms),
        closeTo(3.0, 0.05));
  });
}
