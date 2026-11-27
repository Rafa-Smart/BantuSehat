import 'dart:math' as math;

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/utils/uuid_v4.dart';
import 'package:healty_mobile/domain/services/cognitive_screening_service.dart';
import 'package:healty_mobile/domain/services/color_plate_generator.dart';
import 'package:healty_mobile/domain/services/digits_in_noise_service.dart';
import 'package:healty_mobile/domain/services/hearing_screening_service.dart';
import 'package:healty_mobile/domain/services/motor_assessment_service.dart';
import 'package:healty_mobile/domain/services/thi_questionnaire.dart';
import 'package:healty_mobile/domain/services/vision_suite_service.dart';
import 'package:healty_mobile/domain/services/visual_acuity_staircase.dart';

void main() {
  test('generateUuidV4 emits RFC 4122 compliant UUID v4', () {
    final id = generateUuidV4();
    expect(
      RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
          .hasMatch(id),
      isTrue,
    );
  });

  group('VisualAcuityStaircase', () {
    test('reaches ceiling cleanly on all-correct responses', () {
      final sc = VisualAcuityStaircase();
      while (!sc.isFinished) {
        sc.recordResponse(expectedDirection: 'up', responseDirection: 'up');
      }
      final summary = sc.summarize();
      expect(summary.estimatedLogMar, closeTo(-0.1, 0.01));
      expect(summary.snellenEquivalent, '6/4.8');
      expect(summary.whoIndicativeBand, 'normal');
      expect(summary.reliabilityGrade, 'high');
    });

    test('converges via reversals when threshold is around 0.4 logMAR', () {
      final sc = VisualAcuityStaircase();
      while (!sc.isFinished) {
        final canSee = sc.currentLogMar >= 0.4;
        sc.recordResponse(
          expectedDirection: 'right',
          responseDirection: canSee ? 'right' : null,
        );
      }
      final summary = sc.summarize();
      expect(summary.reversals, greaterThanOrEqualTo(3));
      expect(summary.estimatedLogMar, inInclusiveRange(0.25, 0.55));
      expect(summary.unsureCount, greaterThan(0));
    });
  });

  group('Vision Suite v2', () {
    test('Pelli-Robson fractional scoring and 6-AFC choices', () {
      expect(computePelliRobsonLogCs([3, 3, 3, 2, 1]), closeTo(0.45, 0.01));
      final choices = buildContrastLetterChoices('K', 99);
      expect(choices.length, 6);
      expect(choices.toSet().length, 6);
      expect(choices.contains('K'), isTrue);
    });

    test('Amsler 20x20 summary computes quadrants and mark counts', () {
      final summary = summarizeAmslerGrid({
        'R2C3': AmslerMarkType.wavy,
        'R15C16': AmslerMarkType.scotoma,
        'R14C2': AmslerMarkType.blur,
      });
      expect(summary.isNormal, isFalse);
      expect(summary.markedCount, 3);
      expect(summary.marksByType['wavy'], 1);
      expect(summary.marksByQuadrant['upper_left'], 1);
      expect(summary.marksByQuadrant['lower_right'], 1);
      expect(summary.marksByQuadrant['lower_left'], 1);
    });

    test('Duochrome 3-trial checks consistency', () {
      final consistent = summarizeDuochromeTrials(['red', 'red', 'equal']);
      expect(consistent.consistent, isTrue);
      expect(consistent.preference, 'red');
      final inconsistent = summarizeDuochromeTrials(['red', 'green', 'equal']);
      expect(inconsistent.consistent, isFalse);
      expect(inconsistent.preference, 'equal');
    });

    test('Visual Field 20-trial schedule has 16 stimuli, 2 blank, 2 fixation checks', () {
      final sched = buildVisualFieldSchedule(55);
      expect(sched.length, 20);
      expect(sched.where((s) => s.kind == VisualFieldTrialKind.stimulus).length, 16);
      expect(sched.where((s) => s.kind == VisualFieldTrialKind.blankCatch).length, 2);
      expect(sched.where((s) => s.kind == VisualFieldTrialKind.fixationCatch).length, 2);
    });

    test('Extended 12-plate color session covers 2 controls + protan/deutan/tritan', () {
      final plates = buildExtendedColorSession(77);
      expect(plates.length, 12);
      final answers = plates.map<int?>((p) => p.digit).toList();
      final score = scoreColorSession(plates, answers);
      expect(score.controlPassed, isTrue);
      expect(score.controlTotal, 2);
      expect(score.protanTotal, 4);
      expect(score.deutanTotal, 4);
      expect(score.tritanTotal, 2);
      expect(score.outcome, 'no_indication');
    });
  });

  group('Hearing, THI-25 & Digits-in-Noise', () {
    test('HughsonWestlakeEngine completes both ears and computes thresholds', () {
      final eng = HughsonWestlakeEngine(seed: 12);
      while (!eng.isFinished) {
        final p = eng.currentPrompt;
        if (p.isCatchTrial) {
          eng.recordResponse(heard: false);
        } else {
          eng.recordResponse(heard: p.relativeDb >= -18);
        }
      }
      final summary = eng.summarize();
      expect(summary.rightHeardHz.length, hearingFrequenciesHz.length);
      expect(summary.leftHeardHz.length, hearingFrequenciesHz.length);
      expect(summary.reliabilityGrade, 'high');
      expect(summary.asymmetricAlert, isFalse);
    });

    test('THI-25 evaluates subscales and 5 grades accurately', () {
      final allYes = {for (var i = 1; i <= 25; i++) i: 4};
      final cat = evaluateThi25(allYes);
      expect(cat.totalScore, 100);
      expect(cat.functionalScore, 44);
      expect(cat.emotionalScore, 36);
      expect(cat.catastrophicScore, 20);
      expect(cat.grade, 5);

      final mild = evaluateThi25({1: 4, 2: 2, 3: 4, 5: 2, 10: 4, 15: 4});
      expect(mild.totalScore, 20);
      expect(mild.grade, 2);
    });

    test('DigitsInNoiseSession adapts SNR and computes SRT-50', () {
      final din = DigitsInNoiseSession(seed: 9);
      while (!din.isFinished) {
        din.submitResponse(din.currentTriplet);
      }
      final summary = din.summarize();
      expect(summary.trials, 12);
      expect(summary.correctTriplets, 12);
      expect(summary.srtRelDb, lessThan(-5.0));
      expect(summary.band, 'good');
    });
  });

  group('Cognitive v2 Services', () {
    test('Spatial TMT nodes stay within bounds and Stroop builds balanced 24 trials', () {
      final nodes = generateSpatialTrailNodes(tmtBSequence16, 11);
      expect(nodes.length, 16);
      expect(nodes.every((n) => n.nx >= 0.08 && n.nx <= 0.92), isTrue);

      final stroop = buildStroopTrials(seed: 19, perCondition: 8);
      expect(stroop.length, 24);
      expect(stroop.where((t) => t.condition == StroopCondition.neutral).length, 8);
      expect(stroop.where((t) => t.condition == StroopCondition.congruent).length, 8);
      expect(stroop.where((t) => t.condition == StroopCondition.incongruent).length, 8);
    });

    test('DigitSpanEngine advances on 1/2 pass and discontinues on 2/2 miss', () {
      final ds = DigitSpanEngine(seed: 5);
      // Pass 1st trial of len 3, miss 2nd -> should advance to len 4
      expect(ds.submit(ds.expectedAnswer), isTrue);
      expect(ds.submit('wrong'), isFalse);
      expect(ds.currentLength, 4);
      // Fail both trials at len 4 -> switch to backward
      ds.submit('wrong');
      ds.submit('wrong');
      expect(ds.backward, isTrue);
      expect(ds.maxForward, 3);
    });

    test('ClockDrawing kinematics detects circular contour and 4 quadrants', () {
      final circle = List<ClockStrokePoint>.generate(40, (i) {
        final ang = 2 * math.pi * i / 39;
        return ClockStrokePoint(
          120 + 80 * math.cos(ang),
          120 + 80 * math.sin(ang),
          1000 + i * 50,
        );
      });
      final summary = analyzeClockDrawing(strokes: [circle], canvasSize: 240);
      expect(summary.quadrantCoverage, 4);
      expect(summary.contourCircularity, greaterThan(0.85));
    });
  });

  group('Motor v2 Services', () {
    test('Spiral handles offset start angle cleanly and detects synthetic 6 Hz tremor', () {
      final points = <SpiralPoint>[];
      const durationMs = 4000;
      const n = 160;
      for (var i = 0; i < n; i++) {
        final t = i / 40.0;
        final theta = 1.2 + i * 0.10; // starts at non-zero angle!
        final tremor = 3.5 * math.sin(2 * math.pi * 6.0 * t);
        final r = 8.0 + 6.0 * theta + tremor;
        points.add(
          SpiralPoint(
            x: 150 + r * math.cos(theta),
            y: 150 + r * math.sin(theta),
            timestampMs: (t * 1000).round(),
          ),
        );
      }
      final summary = analyzeArchimedesSpiral(
        points: points,
        centerX: 150,
        centerY: 150,
      );
      expect(summary.meanRadialErrorPx, lessThan(4.5));
      expect(summary.dominantTremorHz, closeTo(6.0, 0.6));
      expect(summary.durationMs, closeTo(durationMs, 100));
    });

    test('Finger tapping computes fatigue slope and 2D posturography computes 95% area', () {
      final taps = [0, 150, 300, 450, 600, 1000, 1500, 2200, 3100, 4200, 6000, 8200];
      final summary = analyzeFingerTapping(taps, durationSec: 10);
      expect(summary.fatigueSlopePerBin, lessThan(0));
      expect(summary.hesitationCount, greaterThan(0));

      final swaySamples = List<({double ml, double ap})>.generate(
        50,
        (i) => (ml: 0.2 * math.sin(i * 0.3), ap: 0.35 * math.cos(i * 0.2)),
      );
      final post = analyzePosturography2D(swaySamples, gyroRms: 0.14);
      expect(post.swayPathLength, greaterThan(1.0));
      expect(post.swayArea95, greaterThan(0.1));
      expect(post.gyroRms, 0.14);
    });
  });
}
