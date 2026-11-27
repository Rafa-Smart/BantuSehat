import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  buildColorSession,
  digitContains,
  generateColorPlate,
  scoreColorSession,
} from '@/domain/services/color-plate-generator';
import { ColorVisionScreen } from '@/presentation/color-vision/color-vision-screen';

describe('color-plate-generator', () => {
  it('generates deterministic dense non-overlapping plates', () => {
    const a = generateColorPlate(5, 'redGreen', 42);
    const b = generateColorPlate(5, 'redGreen', 42);
    expect(a.dots.length).toBe(b.dots.length);
    expect(a.dots.length).toBeGreaterThan(200);
    expect(a.dots[0]?.rgb).toBe(b.dots[0]?.rgb);
    const figCount = a.dots.filter((d) => digitContains(5, d.x, d.y)).length;
    expect(figCount).toBeGreaterThan(30);
    expect(figCount).toBeLessThan(a.dots.length);
  });

  it('builds 8 distinct plates with control first and scores outcomes', () => {
    const session = buildColorSession(123);
    expect(session).toHaveLength(8);
    expect(session[0]?.kind).toBe('control');
    expect(new Set(session.map((p) => p.digit)).size).toBe(8);

    const allCorrect = session.map((p) => p.digit);
    expect(scoreColorSession(session, allCorrect).outcome).toBe('no_indication');

    const failedMany = allCorrect.map((d, idx) => (idx >= 1 && idx <= 4 ? null : d));
    expect(scoreColorSession(session, failedMany).outcome).toBe('possible_indication');

    const failedControl = [null, ...allCorrect.slice(1)];
    expect(scoreColorSession(session, failedControl).outcome).toBe('invalid_control');
  });
});

describe('ColorVisionScreen', () => {
  it('renders non-Ishihara disclaimer and start button', () => {
    const html = renderToString(<ColorVisionScreen />);
    expect(html).toContain('Skrining Persepsi Warna (Indikatif)');
    expect(html).toContain('bukan plat Ishihara');
    expect(html).toContain('Mulai Skrining Warna');
  });
});
