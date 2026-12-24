import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  contrastGrayChannel,
  jaegerFontSizePx,
  summarizeVisualField,
} from '@/domain/services/vision-suite';
import { VisionSuiteScreen } from '@/presentation/vision/vision-suite-screen';

describe('VisionSuite', () => {
  it('computes contrast gray channel and Jaeger scaling deterministically', () => {
    expect(contrastGrayChannel(0)).toBe(0);
    expect(contrastGrayChannel(1.95)).toBeGreaterThan(240);
    expect(jaegerFontSizePx(14, 4)).toBeGreaterThan(jaegerFontSizePx(1, 4));
  });

  it('summarizes visual field missed quadrants and median RT', () => {
    const summary = summarizeVisualField(
      [
        { quadrant: 'upper_left', seen: true, rtMs: 320 },
        { quadrant: 'upper_right', seen: false, rtMs: null },
        { quadrant: 'lower_left', seen: true, rtMs: 410 },
        { quadrant: 'lower_right', seen: true, rtMs: 380 },
      ],
      1,
    );
    expect(summary.missedCount).toBe(1);
    expect(summary.missedByQuadrant.upper_right).toBe(1);
    expect(summary.medianRtMs).toBe(380);
    expect(summary.falsePositives).toBe(1);
  });

  it('renders VisionSuiteScreen with all 5 subtest tabs', () => {
    const html = renderToString(<VisionSuiteScreen />);
    expect(html).toContain('Lima Tes Penglihatan Lainnya');
    expect(html).toContain('Kontras Huruf');
    expect(html).toContain('Garis Kisi (Amsler)');
    expect(html).toContain('Baca Dekat (Jaeger)');
    expect(html).toContain('Merah–Hijau (Duokrom)');
    expect(html).toContain('Luas Pandangan');
  });
});
