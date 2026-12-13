import { describe, expect, it } from 'vitest';
import { digitContains, generateColorPlate, type PlateKind } from '@/domain/services/color-plate-generator';

const lin = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const channels = (rgb: number) => [lin((rgb >> 16) & 255), lin((rgb >> 8) & 255), lin(rgb & 255)] as const;

/** Luminance as seen by a dichromat who lacks the named cone (approximation). */
const CONE_LUMINANCE: Partial<Record<PlateKind, (c: readonly [number, number, number]) => number>> = {
  protan: ([, g, b]) => 0.9 * g + 0.1 * b,
  tritan: ([r, g]) => 0.3 * r + 0.7 * g,
};

function figureToBackgroundRatio(kind: PlateKind, digit: number): number {
  const luminance = CONE_LUMINANCE[kind];
  if (!luminance) throw new Error('kind has no cone model');
  const plate = generateColorPlate(digit, kind, 4242);
  let fig = 0;
  let figN = 0;
  let bg = 0;
  let bgN = 0;
  for (const dot of plate.dots) {
    const y = luminance(channels(dot.rgb));
    if (digitContains(digit, dot.x, dot.y)) {
      fig += y;
      figN += 1;
    } else {
      bg += y;
      bgN += 1;
    }
  }
  return fig / figN / (bg / bgN);
}

describe('protan/tritan plates carry no luminance cue for the missing cone', () => {
  it.each([
    ['protan', 5],
    ['protan', 8],
    ['tritan', 3],
    ['tritan', 7],
  ] as const)('%s plate digit %i has figure/background luminance within 15%%', (kind, digit) => {
    const ratio = figureToBackgroundRatio(kind, digit);
    expect(ratio).toBeGreaterThan(0.85);
    expect(ratio).toBeLessThan(1.15);
  });
});
