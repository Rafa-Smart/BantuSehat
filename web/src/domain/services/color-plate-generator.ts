/**
 * Deterministic pseudo-isochromatic plate generator (own implementation, NOT Ishihara).
 * Supports legacy 8-plate session and extended 12-plate multi-axis (Protan/Deutan/Tritan + 2 Controls).
 */

export interface PlateDot {
  x: number;
  y: number;
  r: number;
  rgb: number;
}

export type PlateKind = 'control' | 'redGreen' | 'protan' | 'deutan' | 'tritan';

export interface ColorPlate {
  digit: number;
  kind: PlateKind;
  dots: PlateDot[];
}

export interface ColorScreeningScore {
  testCorrect: number;
  testTotal: number;
  controlPassed: boolean;
  controlCorrect: number;
  controlTotal: number;
  protanCorrect: number;
  protanTotal: number;
  deutanCorrect: number;
  deutanTotal: number;
  tritanCorrect: number;
  tritanTotal: number;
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

// Screen coordinate convention: -Y is top, +Y is bottom, -X is left, +X is right.
// Matches both SVG viewBox="-1 -1 2 2" and Flutter Canvas (c.dy + d.y * radius).
function inSegment(seg: string, x: number, y: number): boolean {
  switch (seg) {
    case 'a': // Top horizontal bar
      return Math.abs(y + HALF_HEIGHT) <= THICK && Math.abs(x) <= HALF_WIDTH + THICK;
    case 'g': // Middle horizontal bar
      return Math.abs(y) <= THICK && Math.abs(x) <= HALF_WIDTH + THICK;
    case 'd': // Bottom horizontal bar
      return Math.abs(y - HALF_HEIGHT) <= THICK && Math.abs(x) <= HALF_WIDTH + THICK;
    case 'b': // Top-right vertical bar
      return Math.abs(x - HALF_WIDTH) <= THICK && y <= THICK && y >= -HALF_HEIGHT - THICK;
    case 'c': // Bottom-right vertical bar
      return Math.abs(x - HALF_WIDTH) <= THICK && y >= -THICK && y <= HALF_HEIGHT + THICK;
    case 'f': // Top-left vertical bar
      return Math.abs(x + HALF_WIDTH) <= THICK && y <= THICK && y >= -HALF_HEIGHT - THICK;
    case 'e': // Bottom-left vertical bar
      return Math.abs(x + HALF_WIDTH) <= THICK && y >= -THICK && y <= HALF_HEIGHT + THICK;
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
const DEUTAN_FIGURE = [0x8ca03c, 0x789646, 0xa5aa50, 0x648c3c, 0x94a244];
const DEUTAN_BACKGROUND = [0xd26e46, 0xbe7850, 0xe18c5a, 0xc85f3c, 0xd7855a];
const PROTAN_FIGURE = [0xc9565e, 0xb84e5a, 0xd4686a, 0xa94a54, 0xc25e64];
const PROTAN_BACKGROUND = [0x6e8e7e, 0x7d9682, 0x658476, 0x869a88, 0x728a7c];
const TRITAN_FIGURE = [0x6d79c9, 0x5e6ebd, 0x7d85d2, 0x5664b2, 0x757fc6];
const TRITAN_BACKGROUND = [0x9ea856, 0xabb262, 0x929e4e, 0xb4ba6c, 0x98a252];

function scaleRgb(rgb: number, k: number): number {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (c((rgb >> 16) & 0xff) << 16) | (c((rgb >> 8) & 0xff) << 8) | c(rgb & 0xff);
}

export function rgbToHex(rgb: number): string {
  return `#${(rgb & 0xffffff).toString(16).padStart(6, '0')}`;
}

export function generateColorPlate(digit: number, kind: PlateKind, seed: number): ColorPlate {
  const rnd = createMulberry32(seed);
  const fig =
    kind === 'control'
      ? CONTROL_FIGURE
      : kind === 'protan'
        ? PROTAN_FIGURE
        : kind === 'tritan'
          ? TRITAN_FIGURE
          : DEUTAN_FIGURE;
  const bg =
    kind === 'control'
      ? CONTROL_BACKGROUND
      : kind === 'protan'
        ? PROTAN_BACKGROUND
        : kind === 'tritan'
          ? TRITAN_BACKGROUND
          : DEUTAN_BACKGROUND;
  const dots: PlateDot[] = [];
  // A dot can overlap only dots in its own or adjacent grid cells. The cell
  // width exceeds the largest possible sum of radii plus the gap (0.134).
  const cellWidth = 0.14;
  const cells = new Map<string, PlateDot[]>();

  for (let attempt = 0; attempt < 7000; attempt += 1) {
    const r = 0.028 + rnd() * 0.036;
    const angle = rnd() * 2 * Math.PI;
    const dist = Math.sqrt(rnd()) * (1 - r - 0.01);
    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;

    const cellX = Math.floor((x + 1) / cellWidth);
    const cellY = Math.floor((y + 1) / cellWidth);
    let ok = true;
    for (let dxCell = -1; dxCell <= 1 && ok; dxCell += 1) {
      for (let dyCell = -1; dyCell <= 1 && ok; dyCell += 1) {
        for (const d of cells.get(`${cellX + dxCell},${cellY + dyCell}`) ?? []) {
          const dx = d.x - x;
          const dy = d.y - y;
          const min = d.r + r + 0.006;
          if (dx * dx + dy * dy < min * min) {
            ok = false;
            break;
          }
        }
      }
    }
    if (!ok) continue;

    const inside = digitContains(digit, x, y);
    const palette = inside ? fig : bg;
    const base = palette[Math.floor(rnd() * palette.length)] ?? palette[0] ?? 0;
    const k = kind === 'control' ? 0.95 + rnd() * 0.1 : 0.8 + rnd() * 0.4;
    const dot = { x, y, r, rgb: scaleRgb(base, k) };
    dots.push(dot);
    const key = `${cellX},${cellY}`;
    const bucket = cells.get(key);
    if (bucket) bucket.push(dot);
    else cells.set(key, [dot]);
  }

  return { digit, kind, dots };
}

function shuffleNumbers(list: readonly number[], rnd: () => number): number[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    const a = out[i];
    const b = out[j];
    if (a !== undefined && b !== undefined) {
      out[i] = b;
      out[j] = a;
    }
  }
  return out;
}

export function buildColorSession(seed: number): ColorPlate[] {
  const rnd = createMulberry32(seed);
  const digits = shuffleNumbers(SUPPORTED_DIGITS, rnd);
  const plates: ColorPlate[] = [generateColorPlate(digits[0] ?? 2, 'control', seed + 1)];
  for (let i = 1; i < digits.length; i += 1) {
    plates.push(generateColorPlate(digits[i] ?? 2, 'redGreen', seed + 1 + i));
  }
  return plates;
}

export function buildExtendedColorSession(seed: number): ColorPlate[] {
  const rnd = createMulberry32(seed);
  const d1 = shuffleNumbers(SUPPORTED_DIGITS, rnd);
  const d2 = shuffleNumbers(SUPPORTED_DIGITS, rnd);
  const kinds: readonly PlateKind[] = [
    'control',
    'protan',
    'deutan',
    'protan',
    'tritan',
    'deutan',
    'control',
    'deutan',
    'protan',
    'tritan',
    'deutan',
    'protan',
  ];
  return kinds.map((kind, i) => {
    const digit = d1[i] ?? d2[i - d1.length] ?? 5;
    return generateColorPlate(digit, kind, seed + 17 + i * 31);
  });
}

export function buildColorDigitChoices(targetDigit: number, seed: number): number[] {
  const rnd = createMulberry32(seed);
  const distractors = shuffleNumbers(
    SUPPORTED_DIGITS.filter((d) => d !== targetDigit),
    rnd,
  );
  return shuffleNumbers([targetDigit, ...distractors.slice(0, 3)], rnd);
}

export function scoreColorSession(
  plates: ColorPlate[],
  answers: Array<number | null>,
): ColorScreeningScore {
  let controlTotal = 0;
  let controlCorrect = 0;
  let testTotal = 0;
  let testCorrect = 0;
  let protanTotal = 0;
  let protanCorrect = 0;
  let deutanTotal = 0;
  let deutanCorrect = 0;
  let tritanTotal = 0;
  let tritanCorrect = 0;

  for (let i = 0; i < plates.length; i += 1) {
    const plate = plates[i];
    if (!plate) continue;
    const ok = answers[i] === plate.digit;
    if (plate.kind === 'control') {
      controlTotal += 1;
      if (ok) controlCorrect += 1;
    } else {
      testTotal += 1;
      if (ok) testCorrect += 1;
      if (plate.kind === 'protan') {
        protanTotal += 1;
        if (ok) protanCorrect += 1;
      } else if (plate.kind === 'deutan' || plate.kind === 'redGreen') {
        deutanTotal += 1;
        if (ok) deutanCorrect += 1;
      } else if (plate.kind === 'tritan') {
        tritanTotal += 1;
        if (ok) tritanCorrect += 1;
      }
    }
  }

  const controlPassed = controlTotal > 0 && controlCorrect === controlTotal;
  let outcome: ColorScreeningScore['outcome'];
  if (!controlPassed) {
    outcome = 'invalid_control';
  } else if (testCorrect >= testTotal - 1) {
    outcome = 'no_indication';
  } else {
    outcome = 'possible_indication';
  }
  return {
    testCorrect,
    testTotal,
    controlPassed,
    controlCorrect,
    controlTotal,
    protanCorrect,
    protanTotal,
    deutanCorrect,
    deutanTotal,
    tritanCorrect,
    tritanTotal,
    outcome,
    platesTotal: testTotal + controlTotal,
    platesCorrect: testCorrect + controlCorrect,
  };
}
