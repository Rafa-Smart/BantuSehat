import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/heart_rate_entity.dart';
import 'package:healty_mobile/domain/services/ppg_signal_processor.dart';

List<HeartRateSample> _generateSyntheticPpg({
  required double bpm,
  double durationSeconds = 16.0,
  double fps = 30.0,
  double baselineDrift = 0.25,
}) {
  final totalFrames = (durationSeconds * fps).round();
  final freqHz = bpm / 60.0;
  return List<HeartRateSample>.generate(totalFrames, (i) {
    final t = i / fps;
    // Fundamental systolic peak + small dicrotic notch harmonic + slow drift
    final pulse =
        1.8 * math.sin(2 * math.pi * freqHz * t) +
        0.5 * math.sin(4 * math.pi * freqHz * t - 0.6);
    final drift = baselineDrift * math.sin(2 * math.pi * 0.08 * t);
    return HeartRateSample(
      timestampMs: (t * 1000).round(),
      redIntensity: 185.0 + pulse + drift,
    );
  });
}

void main() {
  group('PpgSignalProcessor', () {
    test('detects fingertip presence only when red dominates bright ROI', () {
      final finger = PpgSignalProcessor.evaluateRgbStats(
        redAvg: 195.0,
        greenAvg: 45.0,
        blueAvg: 32.0,
      );
      expect(finger.fingerDetected, isTrue);

      final emptyRoom = PpgSignalProcessor.evaluateRgbStats(
        redAvg: 95.0,
        greenAvg: 92.0,
        blueAvg: 90.0,
      );
      expect(emptyRoom.fingerDetected, isFalse);

      final darkLens = PpgSignalProcessor.evaluateRgbStats(
        redAvg: 35.0,
        greenAvg: 10.0,
        blueAvg: 10.0,
      );
      expect(darkLens.fingerDetected, isFalse);
    });

    test('estimates 60, 75, 110, and 150 BPM within +-2 BPM on clean PPG', () {
      for (final targetBpm in [60.0, 75.0, 110.0, 150.0]) {
        final samples = _generateSyntheticPpg(bpm: targetBpm);
        final output = PpgSignalProcessor.analyzeSamples(samples);

        expect(output.isValid, isTrue, reason: 'Failed for $targetBpm BPM');
        expect(output.bpm, isNotNull);
        expect(
          (output.bpm! - targetBpm).abs(),
          lessThanOrEqualTo(2),
          reason: 'Expected ~$targetBpm BPM, got ${output.bpm}',
        );
        expect(output.quality, PpgSignalQuality.good);
        expect(output.confidenceScore, greaterThanOrEqualTo(0.75));
      }
    });

    test('rejects flat signal with no pulse', () {
      final flatSamples = List<HeartRateSample>.generate(
        480,
        (i) => HeartRateSample(timestampMs: i * 33, redIntensity: 180.0),
      );
      final output = PpgSignalProcessor.analyzeSamples(flatSamples);
      expect(output.isValid, isFalse);
      expect(output.bpm, isNull);
      expect(output.quality, PpgSignalQuality.poor);
    });

    test('rejects erratic motion artifact noise via SQI gate', () {
      final rng = math.Random(42);
      final noisySamples = List<HeartRateSample>.generate(
        480,
        (i) => HeartRateSample(
          timestampMs: i * 33,
          redIntensity: 170.0 + (rng.nextDouble() - 0.5) * 40.0,
        ),
      );
      final output = PpgSignalProcessor.analyzeSamples(noisySamples);
      expect(output.isValid, isFalse);
      expect(output.rejectionReason, isNotNull);
    });

    test('extracts red dominance from synthetic YUV420 frame', () {
      const width = 32;
      const height = 32;
      final yBytes = Uint8List.fromList(List.filled(width * height, 140));
      final uBytes = Uint8List.fromList(List.filled((width ~/ 2) * (height ~/ 2), 90));
      final vBytes = Uint8List.fromList(List.filled((width ~/ 2) * (height ~/ 2), 210));

      final stats = PpgSignalProcessor.extractStatsFromYuv420(
        width: width,
        height: height,
        yBytes: yBytes,
        uBytes: uBytes,
        vBytes: vBytes,
        yRowStride: width,
        uvRowStride: width ~/ 2,
        uvPixelStride: 1,
      );
      expect(stats.redAverage, greaterThan(180.0));
      expect(stats.fingerDetected, isTrue);
    });
  });
}
