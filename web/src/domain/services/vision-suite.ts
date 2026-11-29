export const CONTRAST_LOG_CS_LEVELS = [
  0.0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2, 1.35, 1.5, 1.65, 1.8, 1.95,
] as const;

export const SLOAN_CONTRAST_LETTERS = [
  'C', 'D', 'H', 'K', 'N', 'O', 'R', 'S', 'V', 'Z',
] as const;

/**
 * Converts logCS to gamma-corrected sRGB foreground grayscale channel (0..253)
 * on white (#FFFFFF) background using the inverse IEC 61966-2-1 sRGB transfer curve.
 */
export function contrastGrayChannel(logCs: number): number {
  const clamped = Math.min(2.2, Math.max(0, logCs));
  const weberContrast = Math.min(1, Math.max(0.005, Math.pow(10, -clamped)));
  const linearLuminance = Math.max(0, Math.min(1, 1 - weberContrast));
  const srgb =
    linearLuminance <= 0.0031308
      ? 12.92 * linearLuminance
      : 1.055 * Math.pow(linearLuminance, 1 / 2.4) - 0.055;
  return Math.min(253, Math.max(0, Math.round(255 * srgb)));
}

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

export function buildContrastLetterChoices(target: string, seed: number): string[] {
  const rnd = createMulberry32(seed);
  const pool = SLOAN_CONTRAST_LETTERS.filter((c) => c !== target);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    const a = pool[i];
    const b = pool[j];
    if (a !== undefined && b !== undefined) {
      pool[i] = b;
      pool[j] = a;
    }
  }
  const choices = [target, ...pool.slice(0, 5)];
  for (let i = choices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    const a = choices[i];
    const b = choices[j];
    if (a !== undefined && b !== undefined) {
      choices[i] = b;
      choices[j] = a;
    }
  }
  return choices;
}

export function computePelliRobsonLogCs(correctPerTriplet: readonly number[]): number {
  let totalLettersCorrect = 0;
  for (const c of correctPerTriplet) {
    const safeC = Math.max(0, Math.min(3, c));
    totalLettersCorrect += safeC;
    if (safeC < 2) break;
  }
  const score = Math.max(0, Math.min(42, totalLettersCorrect - 3)) * 0.05;
  return Number(Math.max(0, Math.min(2.1, score)).toFixed(2));
}

// ── Amsler Grid 20x20 ───────────────────────────────────────────────────────
export const AMSLER_GRID_DIMENSION = 20;
export type AmslerMarkType = 'wavy' | 'scotoma' | 'blur';

export interface AmslerSummary {
  isNormal: boolean;
  markedCount: number;
  affectedPct: number;
  marksByType: Record<AmslerMarkType, number>;
  marksByQuadrant: Record<VisionQuadrant, number>;
}

export function summarizeAmslerGrid(
  marks: Record<string, AmslerMarkType>,
  gridSize = AMSLER_GRID_DIMENSION,
): AmslerSummary {
  const marksByType: Record<AmslerMarkType, number> = { wavy: 0, scotoma: 0, blur: 0 };
  const marksByQuadrant: Record<VisionQuadrant, number> = {
    upper_left: 0,
    upper_right: 0,
    lower_left: 0,
    lower_right: 0,
  };
  const half = gridSize / 2;
  const entries = Object.entries(marks);

  for (const [key, type] of entries) {
    marksByType[type] = (marksByType[type] ?? 0) + 1;
    const match = /^R(\d+)C(\d+)$/.exec(key);
    if (match) {
      const r = Number(match[1]);
      const c = Number(match[2]);
      const q: VisionQuadrant =
        r < half
          ? c < half
            ? 'upper_left'
            : 'upper_right'
          : c < half
            ? 'lower_left'
            : 'lower_right';
      marksByQuadrant[q] += 1;
    }
  }
  const totalCells = gridSize * gridSize;
  const affectedPct =
    totalCells > 0 ? Number(((entries.length / totalCells) * 100).toFixed(1)) : 0;

  return {
    isNormal: entries.length === 0,
    markedCount: entries.length,
    affectedPct,
    marksByType,
    marksByQuadrant,
  };
}

// ── Jaeger Near Vision ──────────────────────────────────────────────────────
export const JAEGER_HEIGHTS_MM: Record<number, number> = {
  14: 2.5,
  10: 1.8,
  7: 1.35,
  5: 1.0,
  3: 0.75,
  2: 0.62,
  1: 0.5,
};

export const JAEGER_LEVELS = [14, 10, 7, 5, 3, 2, 1] as const;

export interface JaegerPassage {
  jLevel: number;
  mEquivalent: string;
  sentence: string;
  keyword: string;
  options: readonly string[];
}

export const JAEGER_PASSAGES: Record<number, JaegerPassage> = {
  14: {
    jLevel: 14,
    mEquivalent: '2.0M · N18',
    sentence: 'Pagi hari matahari terbit hangat di atas kebun teh.',
    keyword: 'kebun teh',
    options: ['kebun teh', 'pantai barat', 'hutan pinus', 'pasar pagi'],
  },
  10: {
    jLevel: 10,
    mEquivalent: '1.4M · N14',
    sentence: 'Minum air putih cukup membantu menjaga fokus sepanjang hari.',
    keyword: 'air putih',
    options: ['air putih', 'kopi hitam', 'teh manis', 'susu hangat'],
  },
  7: {
    jLevel: 7,
    mEquivalent: '1.0M · N10',
    sentence: 'Istirahatkan mata dua puluh detik setiap selesai menatap layar.',
    keyword: 'menatap layar',
    options: ['menatap layar', 'membaca koran', 'mengemudi malam', 'berlari cepat'],
  },
  5: {
    jLevel: 5,
    mEquivalent: '0.8M · N8',
    sentence: 'Cahaya lampu baca sebaiknya datang dari samping agar tidak silau.',
    keyword: 'dari samping',
    options: ['dari samping', 'dari bawah', 'amat redup', 'berkedip cepat'],
  },
  3: {
    jLevel: 3,
    mEquivalent: '0.6M · N6',
    sentence: 'Pemeriksaan refraksi rutin membantu mendeteksi perubahan fokus dini.',
    keyword: 'perubahan fokus',
    options: ['perubahan fokus', 'tekanan darah', 'detak jantung', 'suhu ruangan'],
  },
  2: {
    jLevel: 2,
    mEquivalent: '0.5M · N5',
    sentence: 'Huruf kecil pada etiket obat perlu dibaca teliti sebelum diminum.',
    keyword: 'etiket obat',
    options: ['etiket obat', 'tiket kereta', 'buku catatan', 'peta jalan'],
  },
  1: {
    jLevel: 1,
    mEquivalent: '0.4M · N4',
    sentence: 'Ketajaman baca jarak dekat dinilai pada jarak nyaman sekitar tiga puluh lima sentimeter.',
    keyword: 'tiga puluh lima',
    options: ['tiga puluh lima', 'dua puluh dua', 'lima puluh enam', 'seratus meter'],
  },
};

export function buildJaegerChoices(passage: JaegerPassage, seed: number): string[] {
  const rnd = createMulberry32(seed);
  const out = [...passage.options];
  if (!out.includes(passage.keyword)) {
    out[0] = passage.keyword;
  }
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

export function jaegerFontSizePx(jLevel: number, pixelsPerMm: number): number {
  const mm = JAEGER_HEIGHTS_MM[jLevel] ?? 1.0;
  return Math.max(7, Math.min(96, mm * pixelsPerMm * 1.4));
}

// ── Duochrome 3-Trial Consistency ───────────────────────────────────────────
export type DuochromePref = 'red' | 'green' | 'equal';

export interface DuochromeSummary {
  preference: DuochromePref;
  consistent: boolean;
  agreementCount: number;
}

export function summarizeDuochromeTrials(prefs: readonly DuochromePref[]): DuochromeSummary {
  if (prefs.length === 0) {
    return { preference: 'equal', consistent: false, agreementCount: 0 };
  }
  const counts: Record<DuochromePref, number> = { red: 0, green: 0, equal: 0 };
  for (const p of prefs) {
    counts[p] += 1;
  }
  let bestKey: DuochromePref = 'equal';
  let bestCount = 0;
  for (const k of ['red', 'green', 'equal'] as const) {
    if (counts[k] > bestCount) {
      bestKey = k;
      bestCount = counts[k];
    }
  }
  const consistent = bestCount >= Math.ceil(prefs.length / 2) && bestCount >= 2;
  return {
    preference: consistent ? bestKey : 'equal',
    consistent,
    agreementCount: bestCount,
  };
}

// ── Visual Field (20 Trials/Eye) ────────────────────────────────────────────
export type VisionQuadrant = 'upper_left' | 'upper_right' | 'lower_left' | 'lower_right';
export type VisualFieldTrialKind = 'stimulus' | 'blank_catch' | 'fixation_catch';

export interface VisualFieldScheduleItem {
  kind: VisualFieldTrialKind;
  quadrant?: VisionQuadrant;
  outerRing: boolean;
  dimStimulus: boolean;
  delayMs: number;
}

export function buildVisualFieldSchedule(seed: number): VisualFieldScheduleItem[] {
  const rnd = createMulberry32(seed);
  const quadrants: readonly VisionQuadrant[] = [
    'upper_left',
    'upper_right',
    'lower_left',
    'lower_right',
  ];
  const items: VisualFieldScheduleItem[] = [];
  for (const q of quadrants) {
    for (const outerRing of [false, true]) {
      for (const dimStimulus of [false, true]) {
        items.push({
          kind: 'stimulus',
          quadrant: q,
          outerRing,
          dimStimulus,
          delayMs: 850 + Math.floor(rnd() * 1250),
        });
      }
    }
  }
  for (let i = 0; i < 2; i += 1) {
    items.push({
      kind: 'blank_catch',
      outerRing: false,
      dimStimulus: false,
      delayMs: 900 + Math.floor(rnd() * 1100),
    });
    items.push({
      kind: 'fixation_catch',
      outerRing: false,
      dimStimulus: false,
      delayMs: 950 + Math.floor(rnd() * 1050),
    });
  }
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    const a = items[i];
    const b = items[j];
    if (a && b) {
      items[i] = b;
      items[j] = a;
    }
  }
  return items;
}

export interface VisualFieldTrial {
  quadrant: VisionQuadrant;
  seen: boolean;
  rtMs: number | null;
}

export interface VisualFieldSummary {
  totalTrials: number;
  missedCount: number;
  missedByQuadrant: Record<VisionQuadrant, number>;
  seenRatioByQuadrant: Record<VisionQuadrant, number>;
  medianRtMs: number | null;
  falsePositives: number;
  fixationLosses: number;
  reliabilityGrade: 'high' | 'medium' | 'low';
}

export function summarizeVisualField(
  trials: readonly VisualFieldTrial[],
  falsePositives: number,
  fixationLosses = 0,
): VisualFieldSummary {
  const missedByQuadrant: Record<VisionQuadrant, number> = {
    upper_left: 0,
    upper_right: 0,
    lower_left: 0,
    lower_right: 0,
  };
  const totalByQuadrant: Record<VisionQuadrant, number> = {
    upper_left: 0,
    upper_right: 0,
    lower_left: 0,
    lower_right: 0,
  };
  const rts: number[] = [];
  let missedCount = 0;

  for (const t of trials) {
    totalByQuadrant[t.quadrant] += 1;
    if (!t.seen) {
      missedCount += 1;
      missedByQuadrant[t.quadrant] += 1;
    } else if (t.rtMs !== null) {
      rts.push(t.rtMs);
    }
  }

  const seenRatioByQuadrant: Record<VisionQuadrant, number> = {
    upper_left: 1,
    upper_right: 1,
    lower_left: 1,
    lower_right: 1,
  };
  for (const q of ['upper_left', 'upper_right', 'lower_left', 'lower_right'] as const) {
    const tot = totalByQuadrant[q];
    seenRatioByQuadrant[q] =
      tot > 0 ? Number(((tot - missedByQuadrant[q]) / tot).toFixed(2)) : 1;
  }

  rts.sort((a, b) => a - b);
  let medianRtMs: number | null = null;
  if (rts.length > 0) {
    const mid = Math.floor(rts.length / 2);
    const val = rts[mid];
    if (val !== undefined) medianRtMs = val;
  }

  const reliabilityGrade: VisualFieldSummary['reliabilityGrade'] =
    falsePositives <= 1 && fixationLosses === 0
      ? 'high'
      : falsePositives <= 2 && fixationLosses <= 1
        ? 'medium'
        : 'low';

  return {
    totalTrials: trials.length,
    missedCount,
    missedByQuadrant,
    seenRatioByQuadrant,
    medianRtMs,
    falsePositives,
    fixationLosses,
    reliabilityGrade,
  };
}
