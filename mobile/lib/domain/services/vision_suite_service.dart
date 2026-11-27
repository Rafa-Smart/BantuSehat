import 'dart:math' as math;

// Pure domain helpers for extended non-diagnostic vision screening suite:
// Contrast Sensitivity, Amsler Grid, Jaeger Near Vision, Duochrome, Visual Field.

const contrastLogCsLevels = <double>[
  0.00,
  0.15,
  0.30,
  0.45,
  0.60,
  0.75,
  0.90,
  1.05,
  1.20,
  1.35,
  1.50,
  1.65,
  1.80,
  1.95,
];

/// Converts logCS to foreground grayscale value (0..255) on white (#FFFFFF) background.
int contrastGrayChannel(double logCs) {
  final weber = math.pow(10, -logCs).toDouble().clamp(0.01, 1.0);
  final fg = (255.0 * (1.0 - weber)).round().clamp(0, 253);
  return fg;
}

/// Jaeger J-level physical letter height in mm at 35 cm reading distance.
const jaegerHeightsMm = <int, double>{
  1: 0.50,
  2: 0.62,
  3: 0.75,
  5: 1.00,
  7: 1.35,
  10: 1.80,
  14: 2.50,
};

const jaegerLevels = <int>[14, 10, 7, 5, 3, 2, 1];

double jaegerFontSizeDp(int jLevel, double pixelsPerMm) {
  final mm = jaegerHeightsMm[jLevel] ?? 1.0;
  return (mm * pixelsPerMm * 1.4).clamp(6.0, 96.0);
}

enum VisionQuadrant { upperLeft, upperRight, lowerLeft, lowerRight }

class VisualFieldSummary {
  final int missedCount;
  final Map<String, int> missedByQuadrant;
  final int medianRtMs;
  final int falsePositives;

  const VisualFieldSummary({
    required this.missedCount,
    required this.missedByQuadrant,
    required this.medianRtMs,
    required this.falsePositives,
  });
}

VisualFieldSummary summarizeVisualField({
  required List<({VisionQuadrant quadrant, bool seen, int? rtMs})> trials,
  required int falsePositives,
}) {
  final byQ = <String, int>{
    'upper_left': 0,
    'upper_right': 0,
    'lower_left': 0,
    'lower_right': 0,
  };
  final rts = <int>[];
  var missed = 0;

  for (final t in trials) {
    if (!t.seen) {
      missed++;
      final key = switch (t.quadrant) {
        VisionQuadrant.upperLeft => 'upper_left',
        VisionQuadrant.upperRight => 'upper_right',
        VisionQuadrant.lowerLeft => 'lower_left',
        VisionQuadrant.lowerRight => 'lower_right',
      };
      byQ[key] = (byQ[key] ?? 0) + 1;
    } else if (t.rtMs != null) {
      rts.add(t.rtMs!);
    }
  }

  rts.sort();
  final medianRt = rts.isEmpty
      ? 0
      : rts.length.isOdd
          ? rts[rts.length ~/ 2]
          : ((rts[rts.length ~/ 2 - 1] + rts[rts.length ~/ 2]) / 2).round();

  return VisualFieldSummary(
    missedCount: missed,
    missedByQuadrant: byQ,
    medianRtMs: medianRt,
    falsePositives: falsePositives,
  );
}
