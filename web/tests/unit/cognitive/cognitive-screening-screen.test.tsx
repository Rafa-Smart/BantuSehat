import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  CognitiveScreeningScreen,
  computeMedianMs,
} from '@/presentation/cognitive/cognitive-screening-screen';

describe('CognitiveScreeningScreen', () => {
  it('computes median reaction time deterministically', () => {
    expect(computeMedianMs([240, 310, 520, 290])).toBe(300);
    expect(computeMedianMs([200, 350, 400])).toBe(350);
  });

  it('renders non-diagnostic disclaimer and age confirmation', () => {
    const html = renderToString(<CognitiveScreeningScreen />);
    expect(html).toContain('Latihan &amp; Pemantauan Kognitif (Non-Diagnostik)');
    expect(html).toContain('Bukan instrumen Mini-Cog');
    expect(html).toContain('Mulai Tugas Reaksi');
    expect(html).toContain('TMT-B (1-A-2-B)');
    expect(html).toContain('Stroop');
    expect(html).toContain('Digit Span');
    expect(html).toContain('SDMT (60s)');
    expect(html).toContain('Gambar Jam');
  });
});
