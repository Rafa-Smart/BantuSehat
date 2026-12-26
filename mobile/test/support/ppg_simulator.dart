import 'dart:math' as math;

import 'package:healty_mobile/domain/entities/heart_rate_entity.dart';

/// Simulator PPG jari yang meniru kamera ponsel sungguhan: gelombang tidak
/// sinusoidal (tanjakan sistolik + takik dikrotik), variasi antar-detak (HRV),
/// baseline naik-turun karena napas/tekanan jari, noise sensor, jitter waktu
/// frame, dan kuantisasi 8-bit.
List<HeartRateSample> simulateRealisticPpg({
  required double bpm,
  int seed = 1,
  double seconds = 16,
  double fps = 30,
  double pulseAmplitude = 1.2,
  double noiseSigma = 0.25,
  double breathingAmplitude = 2.0,
  double hrvFraction = 0.05,
  double fpsJitter = 0.25,
  double stepDrift = 0.0,
  double startMs = 4000,
}) {
  final rnd = math.Random(seed);
  double gauss() {
    final u1 = 1 - rnd.nextDouble();
    final u2 = rnd.nextDouble();
    return math.sqrt(-2 * math.log(u1)) * math.cos(2 * math.pi * u2);
  }

  // Waktu detak dengan variasi RR.
  final beatTimes = <double>[];
  var t = -0.5;
  while (t < seconds + 1) {
    beatTimes.add(t);
    t += (60 / bpm) * (1 + hrvFraction * gauss()).clamp(0.7, 1.3);
  }

  double pulseAt(double time) {
    var idx = 0;
    for (var i = 0; i < beatTimes.length - 1; i++) {
      if (beatTimes[i] <= time) idx = i;
    }
    final period = beatTimes[idx + 1] - beatTimes[idx];
    final phase = (time - beatTimes[idx]) / period;
    // Sistolik (puncak ~0.18 siklus) + gelombang dikrotik kecil (~0.45).
    double bump(double c, double w) =>
        math.exp(-math.pow((phase - c) / w, 2).toDouble());
    return bump(0.18, 0.09) + 0.32 * bump(0.48, 0.08);
  }

  final dt = 1 / fps;
  final out = <HeartRateSample>[];
  var clock = 0.0;
  final breathHz = 0.22 + 0.05 * rnd.nextDouble();
  while (clock < seconds) {
    final jitter = 1 + fpsJitter * (rnd.nextDouble() - 0.5) * 2;
    clock += dt * jitter;
    final base =
        178 +
        breathingAmplitude * math.sin(2 * math.pi * breathHz * clock) +
        1.2 * math.sin(2 * math.pi * 0.07 * clock) +
        (clock > seconds / 2 ? stepDrift : 0);
    final value = base + pulseAmplitude * pulseAt(clock) + noiseSigma * gauss();
    out.add(
      HeartRateSample(
        timestampMs: (startMs + clock * 1000).round(),
        redIntensity: value.roundToDouble(),
      ),
    );
  }
  return out;
}
