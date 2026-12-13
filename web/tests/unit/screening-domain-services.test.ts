import { describe, expect, it } from 'vitest';
import { scoreTrailMaking } from '@/domain/services/cognitive-task-scoring';
import { DigitsInNoiseSession } from '@/domain/services/digits-in-noise';
import { evaluateThi25, THI_QUESTIONS_25 } from '@/domain/services/thi-questionnaire';
import { CONTRAST_LOG_CS_LEVELS, contrastGrayChannel } from '@/domain/services/vision-suite';
import { classifyLogMarIndicative, logMarToSnellenMetric } from '@/domain/services/visual-acuity-staircase';

describe('THI-25', () => {
  const all = (value: number) => Object.fromEntries(THI_QUESTIONS_25.map((q) => [q.number, value]));

  it('has 25 items and scores 0..100', () => {
    expect(THI_QUESTIONS_25).toHaveLength(25);
    expect(evaluateThi25(all(0)).totalScore).toBe(0);
    expect(evaluateThi25(all(4)).totalScore).toBe(100);
    expect(evaluateThi25(all(2)).totalScore).toBe(50);
  });

  it('maps totals to the five severity grades', () => {
    expect(evaluateThi25(all(0)).grade).toBe(1);
    expect(evaluateThi25(all(4)).grade).toBe(5);
    expect(evaluateThi25(all(2)).grade).toBe(3);
  });

  it('subscale scores add up to the total', () => {
    const r = evaluateThi25(all(4));
    expect(r.functionalScore + r.emotionalScore + r.catastrophicScore).toBe(r.totalScore);
  });
});

describe('visual acuity conversion', () => {
  it('converts logMAR to metric Snellen', () => {
    expect(logMarToSnellenMetric(0)).toBe('6/6');
    expect(logMarToSnellenMetric(0.3)).toBe('6/12');
    expect(logMarToSnellenMetric(1.0)).toBe('6/60');
  });

  it('classifies around the 6/12 referral boundary', () => {
    expect(classifyLogMarIndicative(0.1)).toBe('normal');
    expect(classifyLogMarIndicative(0.3)).toBe('mild_reduction');
    expect(classifyLogMarIndicative(0.47)).toBe('mild_reduction');
    expect(classifyLogMarIndicative(0.48)).toBe('significant_reduction');
    expect(classifyLogMarIndicative(0.6)).toBe('significant_reduction');
    expect(classifyLogMarIndicative(0.7)).toBe('significant_reduction');
  });
});

describe('contrast sensitivity rendering', () => {
  it('renders every logCS level as a distinct gray value', () => {
    const channels = CONTRAST_LOG_CS_LEVELS.map((level) => contrastGrayChannel(level));
    expect(new Set(channels).size).toBe(channels.length);
    expect([...channels].sort((a, b) => a - b)).toEqual(channels);
    expect(Math.max(...channels)).toBeLessThanOrEqual(254);
  });
});

describe('DigitsInNoiseSession', () => {
  it('runs 12 triplets with a 2 dB adaptive step inside -12..+6 dB', () => {
    const session = new DigitsInNoiseSession(7);
    let guard = 0;
    while (!session.isFinished && guard < 50) {
      session.submitResponse(session.currentTriplet);
      guard += 1;
    }
    const s = session.summarize();
    expect(s.trials).toBe(12);
    expect(s.correctTriplets).toBe(12);
    expect(s.snrTrajectory.every((v) => v >= -12 && v <= 6)).toBe(true);
    expect(s.band).toBe('good');
  });

  it('all-wrong answers climb to the easiest SNR and are flagged for referral', () => {
    const session = new DigitsInNoiseSession(7);
    while (!session.isFinished) session.submitResponse('000');
    const s = session.summarize();
    expect(s.correctTriplets).toBe(0);
    expect(s.band).toBe('refer_indicative');
  });

  it('ignores non-digit characters in the response', () => {
    const session = new DigitsInNoiseSession(7);
    const target = session.currentTriplet;
    expect(session.submitResponse(target.split('').join(' - '))).toBe(true);
  });
});

describe('scoreTrailMaking', () => {
  it('uses one error limit for both reliability and normality', () => {
    for (const errors of [0, 3, 4, 5]) {
      const r = scoreTrailMaking(40000, false, null, errors);
      expect(r.rel === 'high').toBe(r.tmtNormal);
    }
  });

  it('computes the B/A ratio only for part B', () => {
    expect(scoreTrailMaking(60000, true, 30000, 0).ratioBA).toBe(2);
    expect(scoreTrailMaking(60000, false, 30000, 0).ratioBA).toBeNull();
  });
});
