import { describe, expect, it } from 'vitest';
import {
  analyzeClockDrawing,
  buildStroopTrials,
  DigitSpanEngine,
  generateSpatialTrailNodes,
  TMT_B_SEQ_16,
} from '@/domain/services/cognitive-screening';
import {
  buildExtendedColorSession,
  scoreColorSession,
} from '@/domain/services/color-plate-generator';
import { DigitsInNoiseSession } from '@/domain/services/digits-in-noise';
import {
  HEARING_FREQUENCIES_HZ,
  HughsonWestlakeEngine,
} from '@/domain/services/hearing-screening';
import {
  analyzeArchimedesSpiral,
  analyzeFingerTapping,
} from '@/domain/services/motor-assessment';
import { evaluateThi25 } from '@/domain/services/thi-questionnaire';
import {
  buildContrastLetterChoices,
  buildVisualFieldSchedule,
  computePelliRobsonLogCs,
  contrastGrayChannel,
  summarizeAmslerGrid,
  summarizeDuochromeTrials,
} from '@/domain/services/vision-suite';
import { VisualAcuityStaircase } from '@/domain/services/visual-acuity-staircase';

describe('v4 psychometric & signal-processing domain services', () => {
  it('VisualAcuityStaircase converges around threshold and converts to Snellen', () => {
    const sc = new VisualAcuityStaircase();
    while (!sc.isFinished) {
      const canSee = sc.currentLogMar >= 0.3;
      sc.recordResponse('up', canSee ? 'up' : null);
    }
    const summary = sc.summarize();
    expect(summary.reversals).toBeGreaterThanOrEqual(3);
    expect(summary.estimatedLogMar).toBeGreaterThanOrEqual(0.15);
    expect(summary.estimatedLogMar).toBeLessThanOrEqual(0.45);
    expect(summary.snellenEquivalent).toMatch(/^6\//);
  });

  it('Vision Suite gamma LUT, Pelli-Robson scoring, Amsler 20x20, Duochrome, and 20-trial VF', () => {
    expect(contrastGrayChannel(0)).toBe(0);
    expect(contrastGrayChannel(1.0)).toBeGreaterThan(230);
    expect(computePelliRobsonLogCs([3, 3, 3, 2, 1])).toBeCloseTo(0.45, 2);
    expect(buildContrastLetterChoices('R', 11)).toContain('R');

    const amsler = summarizeAmslerGrid({ R1C2: 'wavy', R15C16: 'scotoma' });
    expect(amsler.isNormal).toBe(false);
    expect(amsler.marksByQuadrant.upper_left).toBe(1);
    expect(amsler.marksByQuadrant.lower_right).toBe(1);

    expect(summarizeDuochromeTrials(['green', 'green', 'equal']).consistent).toBe(true);
    expect(summarizeDuochromeTrials(['red', 'green', 'equal']).consistent).toBe(false);

    const vf = buildVisualFieldSchedule(42);
    expect(vf.length).toBe(20);
    expect(vf.filter((x) => x.kind === 'fixation_catch').length).toBe(2);
  });

  it('Extended 12-plate color vision covers 2 controls and 3 confusion axes', () => {
    const plates = buildExtendedColorSession(25);
    expect(plates.length).toBe(12);
    const score = scoreColorSession(
      plates,
      plates.map((p) => p.digit),
    );
    expect(score.controlPassed).toBe(true);
    expect(score.protanTotal).toBe(4);
    expect(score.deutanTotal).toBe(4);
    expect(score.tritanTotal).toBe(2);
    expect(score.outcome).toBe('no_indication');
  });

  it('Hughson-Westlake, THI-25, and Digits-in-Noise produce valid summaries', () => {
    const hw = new HughsonWestlakeEngine(HEARING_FREQUENCIES_HZ, 10);
    while (!hw.isFinished) {
      const p = hw.currentPrompt;
      hw.recordResponse(p.isCatchTrial ? false : p.relativeDb >= -18);
    }
    const summary = hw.summarize();
    expect(summary.rightHeardHz.length).toBe(7);
    expect(summary.reliabilityGrade).toBe('high');

    const thiAll = evaluateThi25(
      Object.fromEntries(Array.from({ length: 25 }, (_, i) => [i + 1, 4])),
    );
    expect(thiAll.totalScore).toBe(100);
    expect(thiAll.grade).toBe(5);

    const din = new DigitsInNoiseSession(7);
    while (!din.isFinished) {
      din.submitResponse(din.currentTriplet);
    }
    expect(din.summarize().srtRelDb).toBeLessThan(-5);
  });

  it('Cognitive spatial TMT, 24-trial Stroop, DigitSpanEngine, and ClockDrawing kinematics', () => {
    const nodes = generateSpatialTrailNodes(TMT_B_SEQ_16, 15);
    expect(nodes.length).toBe(16);
    expect(buildStroopTrials(9, 8).length).toBe(24);

    const ds = new DigitSpanEngine(4);
    expect(ds.submit(ds.expectedAnswer)).toBe(true);
    expect(ds.submit('bad')).toBe(false);
    expect(ds.currentLength).toBe(4);

    const circle = Array.from({ length: 36 }, (_, i) => {
      const a = (2 * Math.PI * i) / 35;
      return {
        x: 120 + 75 * Math.cos(a),
        y: 120 + 75 * Math.sin(a),
        timestampMs: 1000 + i * 40,
      };
    });
    const cd = analyzeClockDrawing([circle], 240);
    expect(cd.quadrantCoverage).toBe(4);
    expect(cd.contourCircularity).toBeGreaterThan(0.85);
  });

  it('Spiral detects synthetic 6 Hz tremor and Finger Tapping computes negative fatigue slope', () => {
    const pts = Array.from({ length: 160 }, (_, i) => {
      const t = i / 40;
      const theta = 1.0 + i * 0.1;
      const r = 8 + 6 * theta + 3.5 * Math.sin(2 * Math.PI * 6 * t);
      return {
        x: 150 + r * Math.cos(theta),
        y: 150 + r * Math.sin(theta),
        timestampMs: Math.round(t * 1000),
      };
    });
    const spiral = analyzeArchimedesSpiral(pts, 150, 150);
    expect(spiral.meanRadialErrorPx).toBeLessThan(4.5);
    expect(spiral.dominantTremorHz).toBeGreaterThan(5.2);
    expect(spiral.dominantTremorHz).toBeLessThan(6.8);

    const tap = analyzeFingerTapping([0, 150, 300, 450, 600, 1000, 1600, 2400, 3500, 5000, 7500]);
    expect(tap.fatigueSlopePerBin).toBeLessThan(0);
    expect(tap.hesitationCount).toBeGreaterThan(0);
  });
});
