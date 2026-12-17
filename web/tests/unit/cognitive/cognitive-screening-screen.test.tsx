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

  it('renders non-diagnostic disclaimer, demographic context, and all 8 cognitive tasks', () => {
    const html = renderToString(<CognitiveScreeningScreen />);
    expect(html.match(/<h1(?:\s|>)/g)).toHaveLength(1);
    expect(html).toContain('Latihan &amp; Pemantauan Kognitif (Non-Diagnostik)');
    expect(html).toContain('Bukan instrumen Mini-Cog');
    expect(html).toContain('Mulai Tugas Reaksi');
    expect(html).toContain('Memori 5 Kata');
    expect(html).toContain('TMT-A (15)');
    expect(html).toContain('TMT-B (16)');
    expect(html).toContain('Stroop (24)');
    expect(html).toContain('Digit Span');
    expect(html).toContain('SDMT (90s)');
    expect(html).toContain('Gambar Jam');
  });
});
