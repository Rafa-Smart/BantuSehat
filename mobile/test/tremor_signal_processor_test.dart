import 'dart:math' as math;
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/tremor_signal_processor.dart';

void main() {
  test('detects synthetic 5 Hz tremor and computes band power + gyro RMS', () {
    const sampleHz = 50.0;
    const count = 500; // 10 seconds
    final dtMicros = (1000000 / sampleHz).round();
    final accel = List<TremorSample>.generate(count, (i) {
      final t = i / sampleHz;
      return TremorSample(
        timestampMicros: i * dtMicros,
        x: 0.8 * math.sin(2 * math.pi * 5.0 * t),
        y: 0.05 * math.sin(2 * math.pi * 1.0 * t),
        z: 0.0,
      );
    });
    final gyro = List<TremorSample>.generate(count, (i) {
      final t = i / sampleHz;
      return TremorSample(
        timestampMicros: i * dtMicros,
        x: 0.4 * math.sin(2 * math.pi * 5.0 * t),
        y: 0.0,
        z: 0.0,
      );
    });

    final analysis = TremorSignalProcessor.analyze(accel, gyroSamples: gyro);
    expect(analysis.valid, isTrue);
    expect(analysis.dominantFrequencyHz, closeTo(5.0, 0.2));
    expect(analysis.bandPower4To12Ratio, greaterThan(0.8));
    expect(analysis.gyroRmsRadPerSec, isNotNull);
    expect(analysis.gyroRmsRadPerSec!, greaterThan(0.1));
  });

  test('rejects insufficient samples', () {
    final samples = List<TremorSample>.generate(
      100,
      (i) => TremorSample(timestampMicros: i * 20000, x: 0, y: 0, z: 0),
    );
    final analysis = TremorSignalProcessor.analyze(samples);
    expect(analysis.valid, isFalse);
    expect(analysis.rejectionReason, isNotNull);
  });
}
