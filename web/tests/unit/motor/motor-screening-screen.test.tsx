import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  analyzeArchimedesSpiral,
  analyzeFingerTapping,
} from '@/domain/services/motor-assessment';
import { MotorScreeningScreen } from '@/presentation/motor/motor-screening-screen';

describe('MotorScreening', () => {
  it('analyzes Archimedes spiral radial error deterministically', () => {
    const points = Array.from({ length: 30 }, (_, i) => {
      const theta = i * 0.15;
      const r = 8 + 6 * theta;
      return {
        x: 130 + r * Math.cos(theta),
        y: 130 + r * Math.sin(theta),
        timestampMs: i * 40,
      };
    });
    const summary = analyzeArchimedesSpiral(points, 130, 130);
    expect(summary.meanRadialErrorPx).toBeLessThan(2);
    expect(summary.durationMs).toBe(1160);
  });

  it('analyzes finger tapping ITI CV and fatigue ratio', () => {
    const summary = analyzeFingerTapping([0, 200, 400, 600, 900, 1200, 1500]);
    expect(summary.totalTaps).toBe(7);
    expect(summary.meanItiMs).toBe(250);
    expect(summary.fatigueRatio).toBeGreaterThan(1.2);
  });

  it('renders MotorScreeningScreen with Spiral and Finger Tapping tabs', () => {
    const html = renderToString(<MotorScreeningScreen />);
    expect(html.match(/<h1(?:\s|>)/g)).toHaveLength(1);
    expect(html).toContain('Tes Gerak &amp; Tremor');
    expect(html).toContain('Gambar Spiral');
    expect(html).toContain('Ketuk Jari (10 Detik)');
  });
});
