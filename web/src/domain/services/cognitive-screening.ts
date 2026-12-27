import { createMulberry32 } from './seeded-random';
// Pure TypeScript cognitive screening domain service matching mobile Dart implementation.

export function computeMedianMs(samplesMs: readonly number[]): number {
  if (samplesMs.length === 0) return 0;
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? 0;
  return Math.round(((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2);
}

export function computeIqrMs(samplesMs: readonly number[]): number {
  if (samplesMs.length < 4) return 0;
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const q1 = sorted[Math.floor(sorted.length * 0.25)] ?? 0;
  const q3 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.75))] ?? 0;
  return Math.max(0, q3 - q1);
}


export interface RecallWordSet {
  targets: readonly string[];
  distractors: readonly string[];
  mathDistractors: ReadonlyArray<{ prompt: string; answer: number; choices: readonly number[] }>;
}

export const RECALL_WORD_SETS: readonly RecallWordSet[] = [
  {
    targets: ['Meja', 'Melati', 'Sepeda', 'Biru', 'Dokter'],
    distractors: ['Kursi', 'Mawar', 'Kereta', 'Hijau', 'Guru'],
    mathDistractors: [
      { prompt: '24 − 7 = ?', answer: 17, choices: [17, 15, 19] },
      { prompt: '13 + 9 = ?', answer: 22, choices: [20, 24, 22] },
      { prompt: '30 − 12 = ?', answer: 18, choices: [16, 18, 21] },
    ],
  },
  {
    targets: ['Buku', 'Anggrek', 'Perahu', 'Merah', 'Petani'],
    distractors: ['Pena', 'Kamboja', 'Pesawat', 'Kuning', 'Pelukis'],
    mathDistractors: [
      { prompt: '27 − 8 = ?', answer: 19, choices: [17, 21, 19] },
      { prompt: '15 + 7 = ?', answer: 22, choices: [22, 21, 23] },
      { prompt: '40 − 14 = ?', answer: 26, choices: [24, 26, 28] },
    ],
  },
  {
    targets: ['Lampu', 'Teratai', 'Kereta', 'Ungu', 'Koki'],
    distractors: ['Kipas', 'Kenanga', 'Bus', 'Jingga', 'Nelayan'],
    mathDistractors: [
      { prompt: '31 − 6 = ?', answer: 25, choices: [23, 25, 27] },
      { prompt: '14 + 8 = ?', answer: 22, choices: [22, 20, 24] },
      { prompt: '50 − 17 = ?', answer: 33, choices: [31, 35, 33] },
    ],
  },
  {
    targets: ['Jam', 'Matahari', 'Mobil', 'Putih', 'Pilot'],
    distractors: ['Kunci', 'Bulan', 'Truk', 'Hitam', 'Arsitek'],
    mathDistractors: [
      { prompt: '22 − 5 = ?', answer: 17, choices: [15, 18, 17] },
      { prompt: '16 + 9 = ?', answer: 25, choices: [25, 24, 27] },
      { prompt: '36 − 11 = ?', answer: 25, choices: [23, 25, 27] },
    ],
  },
  {
    targets: ['Pintu', 'Kaktus', 'Kapal', 'Cokelat', 'Perawat'],
    distractors: ['Jendela', 'Bambu', 'Becak', 'Abu', 'Sopir'],
    mathDistractors: [
      { prompt: '29 − 6 = ?', answer: 23, choices: [23, 21, 25] },
      { prompt: '18 + 6 = ?', answer: 24, choices: [22, 24, 26] },
      { prompt: '45 − 18 = ?', answer: 27, choices: [25, 29, 27] },
    ],
  },
];

export const TMT_A_SEQ_15 = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15',
] as const;

export const TMT_B_SEQ_16 = [
  '1', 'A', '2', 'B', '3', 'C', '4', 'D', '5', 'E', '6', 'F', '7', 'G', '8', 'H',
] as const;

export interface SpatialTrailNode {
  label: string;
  nx: number;
  ny: number;
}

export function generateSpatialTrailNodes(
  labels: readonly string[],
  seed: number,
): SpatialTrailNode[] {
  const rnd = createMulberry32(seed);
  const cols = 4;
  const rows = Math.ceil(labels.length / cols);
  const slots: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      slots.push({ r, c });
    }
  }
  for (let i = slots.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    const a = slots[i];
    const b = slots[j];
    if (a && b) {
      slots[i] = b;
      slots[j] = a;
    }
  }
  const cellW = 0.84 / cols;
  const cellH = 0.84 / rows;
  return labels.map((label, i) => {
    const slot = slots[i] ?? { r: 0, c: 0 };
    return {
      label,
      nx: 0.08 + (slot.c + 0.25 + rnd() * 0.5) * cellW,
      ny: 0.08 + (slot.r + 0.25 + rnd() * 0.5) * cellH,
    };
  });
}

export type StroopCondition = 'neutral' | 'congruent' | 'incongruent';

export interface StroopTrialSpec {
  condition: StroopCondition;
  displayWord: string;
  inkIndex: number;
}

export const STROOP_COLORS = [
  { label: 'MERAH', css: '#dc2626' },
  { label: 'HIJAU', css: '#16a34a' },
  { label: 'BIRU', css: '#2563eb' },
  { label: 'KUNING', css: '#ca8a04' },
] as const;

export function buildStroopTrials(seed = 77, perCondition = 8): StroopTrialSpec[] {
  const rnd = createMulberry32(seed);
  const trials: StroopTrialSpec[] = [];
  for (let i = 0; i < perCondition; i += 1) {
    const inkN = i % 4;
    trials.push({ condition: 'neutral', displayWord: 'XXXX', inkIndex: inkN });
    const inkC = (i + 1) % 4;
    trials.push({
      condition: 'congruent',
      displayWord: STROOP_COLORS[inkC]?.label ?? 'MERAH',
      inkIndex: inkC,
    });
    const wordI = (i + 2) % 4;
    const inkI = (wordI + 1 + Math.floor(rnd() * 3)) % 4;
    trials.push({
      condition: 'incongruent',
      displayWord: STROOP_COLORS[wordI]?.label ?? 'BIRU',
      inkIndex: inkI,
    });
  }
  for (let i = trials.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    const a = trials[i];
    const b = trials[j];
    if (a && b) {
      trials[i] = b;
      trials[j] = a;
    }
  }
  return trials;
}

export interface StroopSummary {
  neutralMedianMs: number;
  congruentMedianMs: number;
  incongruentMedianMs: number;
  interferenceMs: number;
  accuracyPct: number;
  reliabilityGrade: 'high' | 'medium' | 'low';
}

export function summarizeStroop(
  neutralRtsMs: readonly number[],
  congruentRtsMs: readonly number[],
  incongruentRtsMs: readonly number[],
  correctCount: number,
  totalTrials: number,
): StroopSummary {
  const neutralMedianMs = computeMedianMs(neutralRtsMs);
  const congruentMedianMs = computeMedianMs(congruentRtsMs);
  const incongruentMedianMs = computeMedianMs(incongruentRtsMs);
  const accuracyPct =
    totalTrials > 0 ? Math.min(100, Math.max(0, Math.round((correctCount / totalTrials) * 100))) : 0;
  const hasData = congruentRtsMs.length > 0 && incongruentRtsMs.length > 0;
  const reliabilityGrade: StroopSummary['reliabilityGrade'] =
    !hasData || accuracyPct < 50 ? 'low' : accuracyPct >= 75 ? 'high' : 'medium';
  return {
    neutralMedianMs,
    congruentMedianMs,
    incongruentMedianMs,
    interferenceMs: hasData ? incongruentMedianMs - congruentMedianMs : 0,
    accuracyPct,
    reliabilityGrade,
  };
}

export class DigitSpanEngine {
  private readonly rnd: () => number;
  backward = false;
  currentLength = 3;
  trialAtLength = 0;
  passedAtLength = 0;
  maxForward = 0;
  maxBackward = 0;
  totalPoints = 0;
  finished = false;
  currentSequence = '';
  /** Seluruh jawaban pasien berurutan (untuk lembar jawaban). */
  readonly attempts: { backward: boolean; length: number; expected: string; input: string; correct: boolean }[] = [];

  constructor(seed = 33) {
    this.rnd = createMulberry32(seed);
    this.generateSequence();
  }

  private generateSequence(): void {
    let out = '';
    let prev = -1;
    for (let i = 0; i < this.currentLength; i += 1) {
      let d = Math.floor(this.rnd() * 10);
      while (d === prev) d = Math.floor(this.rnd() * 10);
      out += String(d);
      prev = d;
    }
    this.currentSequence = out;
  }

  get expectedAnswer(): string {
    return this.backward
      ? this.currentSequence.split('').reverse().join('')
      : this.currentSequence;
  }

  submit(rawInput: string): boolean {
    if (this.finished) return false;
    const ok = rawInput.trim() === this.expectedAnswer;
    this.attempts.push({ backward: this.backward, length: this.currentLength, expected: this.expectedAnswer, input: rawInput, correct: ok });
    if (ok) {
      this.totalPoints += 1;
      this.passedAtLength += 1;
      if (!this.backward) this.maxForward = Math.max(this.maxForward, this.currentLength);
      else this.maxBackward = Math.max(this.maxBackward, this.currentLength);
    }

    if (this.trialAtLength === 0) {
      this.trialAtLength = 1;
      this.generateSequence();
      return ok;
    }

    const maxCap = this.backward ? 8 : 9;
    if (this.passedAtLength > 0 && this.currentLength < maxCap) {
      this.currentLength += 1;
      this.trialAtLength = 0;
      this.passedAtLength = 0;
      this.generateSequence();
      return ok;
    }

    if (!this.backward) {
      this.backward = true;
      this.currentLength = 2;
      this.trialAtLength = 0;
      this.passedAtLength = 0;
      this.generateSequence();
    } else {
      this.finished = true;
    }
    return ok;
  }
}

export const SDMT_SYMBOLS_9 = ['▲', '●', '■', '◆', '★', '✚', '▼', '⬟', '⬢'] as const;

export interface ClockStrokePoint {
  x: number;
  y: number;
  timestampMs: number;
}

export interface ClockKinematicsSummary {
  strokeCount: number;
  completionMs: number;
  inkTimeRatio: number;
  maxHesitationMs: number;
  quadrantCoverage: number;
  contourCircularity: number;
}

export function analyzeClockDrawing(
  strokes: ReadonlyArray<readonly ClockStrokePoint[]>,
  canvasSize: number,
): ClockKinematicsSummary {
  const nonEmpty = strokes.filter((s) => s.length >= 2);
  if (nonEmpty.length === 0) {
    return {
      strokeCount: 0,
      completionMs: 0,
      inkTimeRatio: 0,
      maxHesitationMs: 0,
      quadrantCoverage: 0,
      contourCircularity: 0,
    };
  }
  const firstStroke = nonEmpty[0]!;
  const lastStroke = nonEmpty[nonEmpty.length - 1]!;
  const startMs = firstStroke[0]?.timestampMs ?? 0;
  const endMs = lastStroke[lastStroke.length - 1]?.timestampMs ?? startMs;
  const totalMs = Math.max(1000, endMs - startMs);

  let inkMs = 0;
  let maxPauseMs = 0;
  const quadrants = new Set<number>();
  const half = canvasSize / 2;

  for (let i = 0; i < nonEmpty.length; i += 1) {
    const s = nonEmpty[i]!;
    const sStart = s[0]?.timestampMs ?? 0;
    const sEnd = s[s.length - 1]?.timestampMs ?? sStart;
    inkMs += Math.max(0, sEnd - sStart);
    if (i > 0) {
      const prev = nonEmpty[i - 1]!;
      const pEnd = prev[prev.length - 1]?.timestampMs ?? sStart;
      maxPauseMs = Math.max(maxPauseMs, Math.max(0, sStart - pEnd));
    }
    for (const p of s) {
      quadrants.add((p.y < half ? 0 : 2) + (p.x < half ? 0 : 1));
    }
  }

  const longest = nonEmpty.reduce((a, b) => (a.length >= b.length ? a : b));
  let circularity = 0;
  if (longest.length >= 12) {
    const cx = longest.reduce((acc, p) => acc + p.x, 0) / longest.length;
    const cy = longest.reduce((acc, p) => acc + p.y, 0) / longest.length;
    const radii = longest.map((p) => Math.hypot(p.x - cx, p.y - cy));
    const meanR = radii.reduce((a, b) => a + b, 0) / radii.length;
    if (meanR > canvasSize * 0.15) {
      const varR = radii.reduce((acc, r) => acc + (r - meanR) ** 2, 0) / radii.length;
      circularity = Math.max(0, Math.min(1, 1 - Math.sqrt(varR) / meanR));
    }
  }

  return {
    strokeCount: nonEmpty.length,
    completionMs: totalMs,
    inkTimeRatio: Number(Math.max(0, Math.min(1, inkMs / totalMs)).toFixed(2)),
    maxHesitationMs: maxPauseMs,
    quadrantCoverage: quadrants.size,
    contourCircularity: Number(circularity.toFixed(2)),
  };
}

export const CLOCK_RUBRIC_CRITERIA = [
  'Lingkaran jam tertutup rapi & proporsional',
  'Seluruh angka 1–12 lengkap tanpa duplikasi',
  'Posisi angka terdistribusi wajar di 4 kuadran',
  'Terdapat 2 jarum dengan panjang berbeda',
  'Jarum mengarah tepat ke pukul 11:10',
] as const;
