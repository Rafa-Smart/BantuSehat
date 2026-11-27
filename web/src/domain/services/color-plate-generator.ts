/**
 * Deterministic pseudo-isochromatic plate generator (own implementation, NOT Ishihara).
 * Screening aid only: thresholds are heuristic and not clinically validated.
 */

export interface PlateDot {
  x: number;
  y: number;
  r: number;
  rgb: number;
}

export type PlateKind = 'control' | 'redGreen';

export interface ColorPlate {
  digit: number;
  kind: PlateKind;
  dots: PlateDot[];
}

export interface ColorScreeningScore {
  testCorrect: number;
  testTotal: number;
  controlPassed: boolean;
  outcome: 'invalid_control' | 'no_indication' | 'possible_indication';
  platesTotal: number;
  platesCorrect: number;
}

const SEGMENTS_BY_DIGIT: Record<number, string> = {
  0: 'abcdef',
  2: 'abged',
  3: 'abgcd',
  4: 'fgbc',
  5: 'afgcd',
  6: 'afgedc',
  7: 'abc',
  8: 'abcdefg',
  9: 'abcdfg',
};

export const SUPPORTED_DIGITS = [2, 3, 4, 5, 6, 7, 8, 9] as const;

const HALF_WIDTH = 0.34;
const HALF_HEIGHT = 0.52;
const THICK = 0.1;

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inSegment(seg: string, x: number, y: number): boolean {
  switch (seg) {
    case 'a':
      return Math.abs(y - HALF_HEIGHT) <= THICK && Math.abs(x) <= HALF_WIDTH + THICK;
    case 'g':
      return Math.abs(y) <= THICK && Math.abs(x) <= HALF_WIDTH + THICK;
    case 'd':
      return Math.abs(y + HALF_HEIGHT) <= THICK && Math.abs(x) <= HALF_WIDTH + THICK;
    case 'b':
      return Math.abs(x - HALF_WIDTH) <= THICK && y >= -THICK && y <= HALF_HEIGHT + THICK;
    case 'c':
      return Math.abs(x - HALF_WIDTH) <= THICK && y <= THICK && y >= -HALF_HEIGHT - THICK;
    case 'f':
      return Math.abs(x + HALF_WIDTH) <= THICK && y >= -THICK && y <= HALF_HEIGHT + THICK;
    case 'e':
      return Math.abs(x + HALF_WIDTH) <= THICK && y <= THICK && y >= -HALF_HEIGHT - THICK;
    default:
      return false;
  }
}

export function digitContains(digit: number, x: number, y: number): boolean {
  const segs = SEGMENTS_BY_DIGIT[digit];
  if (!segs) return false;
  for (const ch of segs) {
    if (inSegment(ch, x, y)) return true;
  }
  return false;
}

const CONTROL_FIGURE = [0x1e4696, 0x2858a8, 0x163c82, 0x3264b4];
const CONTROL_BACKGROUND = [0xe6c882, 0xebd296, 0xdcbe78, 0xf0d7a0];
// Red-green confusion pairs: figure greens/olives vs background reds/oranges.
const TEST_FIGURE = [0x8ca03c, 0x789646, 0xa5aa50, 0x648c3c, 0x94a244];
const TEST_BACKGROUND = [0xd26e46, 0xbe7850, 0xe18c5a, 0xc85f3c, 0xd7855a];

function scaleRgb(rgb: number, k: number): number {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (c((rgb >> 16) & 0xff) << 16) | (c((rgb >> 8) & 0xff) << 8) | c(rgb & 0xff);
}

export function rgbToHex(rgb: number): string {
  return `#${(rgb & 0xffffff).toString(16).padStart(6, '0')}`;
}

export function generateColorPlate(digit: number, kind: PlateKind, seed: number): ColorPlate {
  const rnd = createMulberry32(seed);
  const fig = kind === 'control' ? CONTROL_FIGURE : TEST_FIGURE;
  const bg = kind === 'control' ? CONTROL_BACKGROUND : TEST_BACKGROUND;
  const dots: PlateDot[] = [];

  for (let attempt = 0; attempt < 7000; attempt += 1) {
    const r = 0.028 + rnd() * 0.036;
    const angle = rnd() * 2 * Math.PI;
    const dist = Math.sqrt(rnd()) * (1 - r - 0.01);
    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;

    let ok = true;
    for (const d of dots) {
      const dx = d.x - x;
      const dy = d.y - y;
      const min = d.r + r + 0.006;
      if (dx * dx + dy * dy < min * min) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    const inside = digitContains(digit, x, y);
    const palette = inside ? fig : bg;
    const base = palette[Math.floor(rnd() * palette.length)] ?? palette[0] ?? 0;
    const k = kind === 'redGreen' ? 0.8 + rnd() * 0.4 : 0.95 + rnd() * 0.1;
    dots.push({ x, y, r, rgb: scaleRgb(base, k) });
  }

  return { digit, kind, dots };
}

export function buildColorSession(seed: number): ColorPlate[] {
  const rnd = createMulberry32(seed);
  const digits: number[] = [...SUPPORTED_DIGITS];
  for (let i = digits.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = digits[i]!;
    digits[i] = digits[j]!;
    digits[j] = tmp;
  }
  const plates: ColorPlate[] = [generateColorPlate(digits[0] ?? 2, 'control', seed + 1)];
  for (let i = 1; i < digits.length; i += 1) {
    plates.push(generateColorPlate(digits[i] ?? 2, 'redGreen', seed + 1 + i));
  }
  return plates;
}

export function scoreColorSession(plates: ColorPlate[], answers: Array<number | null>): ColorScreeningScore {
  const firstPlate = plates[0];
  const controlPassed = firstPlate !== undefined && answers[0] === firstPlate.digit;
  let correct = 0;
  for (let i = 1; i < plates.length; i += 1) {
    const plate = plates[i];
    if (plate !== undefined && answers[i] === plate.digit) correct += 1;
  }
  const total = plates.length - 1;
  let outcome: ColorScreeningScore['outcome'];
  if (!controlPassed) {
    outcome = 'invalid_control';
  } else if (correct >= total - 1) {
    outcome = 'no_indication';
  } else {
    outcome = 'possible_indication';
  }
  return {
    testCorrect: correct,
    testTotal: total,
    controlPassed,
    outcome,
    platesTotal: total + 1,
    platesCorrect: correct + (controlPassed ? 1 : 0),
  };
}
