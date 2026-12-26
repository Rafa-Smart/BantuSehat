import 'dart:math' as math;

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/heart_rate_entity.dart';
import 'package:healty_mobile/domain/services/ppg_signal_processor.dart';

import 'support/ppg_simulator.dart';

void main() {
  group(
    'PPG pada sinyal realistis (takik dikrotik, napas, noise, jitter fps)',
    () {
      test('akurat dan jarang menolak pada 48–140 bpm', () {
        var total = 0, valid = 0, within4 = 0;
        for (final bpm in [
          48.0,
          55.0,
          62.0,
          70.0,
          80.0,
          90.0,
          100.0,
          115.0,
          130.0,
          140.0,
        ]) {
          for (var seed = 1; seed <= 12; seed++) {
            final fps = [30.0, 24.0, 20.0][seed % 3];
            final o = PpgSignalProcessor.analyzeSamples(
              simulateRealisticPpg(bpm: bpm, seed: seed, fps: fps),
            );
            total++;
            if (!o.isValid) continue;
            valid++;
            if ((o.bpm! - bpm).abs() <= 4) within4++;
          }
        }
        expect(
          valid / total,
          greaterThanOrEqualTo(0.95),
          reason: '$valid/$total valid',
        );
        expect(
          within4 / valid,
          greaterThanOrEqualTo(0.95),
          reason: '$within4/$valid akurat',
        );
      });

      test(
        'tetap terbaca dengan amplitudo denyut kecil dan noise lebih besar',
        () {
          var valid = 0;
          for (var seed = 1; seed <= 20; seed++) {
            final o = PpgSignalProcessor.analyzeSamples(
              simulateRealisticPpg(
                bpm: 72,
                seed: seed,
                pulseAmplitude: 0.7,
                noiseSigma: 0.3,
              ),
            );
            if (o.isValid && (o.bpm! - 72).abs() <= 5) valid++;
          }
          expect(valid, greaterThanOrEqualTo(17));
        },
      );

      test('menolak noise murni (tanpa denyut)', () {
        var accepted = 0;
        for (var seed = 1; seed <= 30; seed++) {
          final o = PpgSignalProcessor.analyzeSamples(
            simulateRealisticPpg(
              bpm: 70,
              seed: seed,
              pulseAmplitude: 0.0,
              noiseSigma: 0.6,
            ),
          );
          if (o.isValid) accepted++;
        }
        expect(accepted, lessThanOrEqualTo(1));
      });

      test('menolak sinyal acak berfrekuensi liar (jari bergeser terus)', () {
        var accepted = 0;
        for (var seed = 1; seed <= 30; seed++) {
          final rnd = math.Random(seed);
          var v = 180.0;
          final samples = [
            for (var i = 0; i < 480; i++)
              HeartRateSample(
                timestampMs: 4000 + i * 33,
                redIntensity: (v += (rnd.nextDouble() - 0.5) * 3)
                    .roundToDouble(),
              ),
          ];
          if (PpgSignalProcessor.analyzeSamples(samples).isValid) accepted++;
        }
        expect(accepted, lessThanOrEqualTo(2));
      });

      test(
        'lonjakan kecerahan mendadak (auto-exposure) tidak menggagalkan hasil',
        () {
          var ok = 0;
          for (var seed = 1; seed <= 15; seed++) {
            final o = PpgSignalProcessor.analyzeSamples(
              simulateRealisticPpg(bpm: 78, seed: seed, stepDrift: 6),
            );
            if (o.isValid && (o.bpm! - 78).abs() <= 5) ok++;
          }
          expect(ok, greaterThanOrEqualTo(12));
        },
      );

      test('taksiran langsung dekat hasil akhir', () {
        final s = simulateRealisticPpg(bpm: 84, seed: 3, seconds: 12);
        final live = PpgSignalProcessor.estimateLiveBpm(s);
        expect(live, isNotNull);
        expect((live! - 84).abs(), lessThanOrEqualTo(6));
      });
    },
  );
}
