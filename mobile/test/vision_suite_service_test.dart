import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/vision_suite_service.dart';

void main() {
  test('contrastGrayChannel increases toward 255 as logCS increases', () {
    expect(contrastGrayChannel(0.0), 0);
    expect(contrastGrayChannel(1.0), greaterThan(220));
    expect(contrastGrayChannel(1.95), lessThanOrEqualTo(254));
    final channels = contrastLogCsLevels.map(contrastGrayChannel).toList();
    expect(channels.toSet().length, channels.length, reason: 'every logCS level must render distinctly');
  });

  test('jaegerFontSizeDp scales monotonically with J-level', () {
    expect(jaegerFontSizeDp(14, 6.0), greaterThan(jaegerFontSizeDp(1, 6.0)));
  });

  test('summarizeVisualField computes missed quadrants and median RT', () {
    final summary = summarizeVisualField(
      trials: const [
        (quadrant: VisionQuadrant.upperLeft, seen: true, rtMs: 300),
        (quadrant: VisionQuadrant.upperRight, seen: true, rtMs: 500),
        (quadrant: VisionQuadrant.lowerLeft, seen: false, rtMs: null),
        (quadrant: VisionQuadrant.lowerRight, seen: false, rtMs: null),
      ],
      falsePositives: 1,
    );
    expect(summary.missedCount, 2);
    expect(summary.missedByQuadrant['lower_left'], 1);
    expect(summary.missedByQuadrant['lower_right'], 1);
    expect(summary.medianRtMs, 400);
    expect(summary.falsePositives, 1);
  });
}
