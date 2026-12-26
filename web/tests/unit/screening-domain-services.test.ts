import { describe, expect, it } from 'vitest';
import { scoreTrailMaking } from '@/domain/services/cognitive-task-scoring';
import { CONTRAST_LOG_CS_LEVELS, contrastGrayChannel } from '@/domain/services/vision-suite';
import { classifyLogMarIndicative, logMarToSnellenMetric } from '@/domain/services/visual-acuity-staircase';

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
