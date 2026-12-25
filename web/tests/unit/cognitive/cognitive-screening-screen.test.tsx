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
    expect(html).toContain('Latihan Daya Ingat &amp; Berpikir (Bukan Diagnosis)');
    expect(html).toContain('Bukan tes Mini-Cog');
    expect(html).toContain('Mulai Tes Reaksi');
    expect(html).toContain('Ingat 5 Kata');
    expect(html).toContain('Sambung Titik A');
    expect(html).toContain('Sambung Titik B');
    expect(html).toContain('Warna &amp; Kata');
    expect(html).toContain('Ingat Angka');
    expect(html).toContain('Cocokkan Simbol');
    expect(html).toContain('Menggambar Jam');
  });
});
