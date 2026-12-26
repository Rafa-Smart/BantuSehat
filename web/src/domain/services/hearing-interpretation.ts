import { HEARING_FREQUENCIES_HZ, type HughsonWestlakeSummary } from './hearing-screening';

// Penafsiran hasil tes nada dalam bahasa awam. Tes ini tidak dikalibrasi (volume ponsel tidak
// diukur), jadi yang dinilai adalah BENTUK hasil: apakah ada nada yang jauh lebih lemah dari nada
// terbaik di telinga yang sama, apakah kiri dan kanan berbeda, dan apakah pengulangan konsisten.

export type HearingLevel = 'normal' | 'monitor' | 'consult';
export type Thresholds = Record<number, number | null>;

export interface HearingRetest {
  rightRelDb: number | null;
  leftRelDb: number | null;
}

export interface HearingConsistency {
  rightDiffDb: number | null;
  leftDiffDb: number | null;
  consistent: boolean;
}

export interface EarFinding {
  label: string;
  level: HearingLevel;
  text: string;
}

export interface HearingInterpretation {
  level: HearingLevel;
  headline: string;
  ears: EarFinding[];
  notes: string[];
}

const WEAK_DB = 12;
const CLEAR_DB = 24;
const STEP_DB = 6;
const BANDS = [
  { name: 'rendah', hz: [250, 500], example: 'suara berat seperti bedug atau suara pria' },
  { name: 'sedang', hz: [1000, 2000], example: 'suara percakapan sehari-hari' },
  { name: 'tinggi', hz: [4000, 6000, 8000], example: 'suara burung, bel, atau huruf s, f, dan t' },
] as const;

const RANK: Record<HearingLevel, number> = { normal: 0, monitor: 1, consult: 2 };
const worstOf = (a: HearingLevel, b: HearingLevel): HearingLevel => (RANK[a] >= RANK[b] ? a : b);

export function compareRetest(main: HughsonWestlakeSummary, retest: HearingRetest): HearingConsistency {
  const diff = (a: number | null | undefined, b: number | null) =>
    typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) : null;
  const rightDiffDb = diff(main.rightThresholdRelDb[1000], retest.rightRelDb);
  const leftDiffDb = diff(main.leftThresholdRelDb[1000], retest.leftRelDb);
  const diffs = [rightDiffDb, leftDiffDb].filter((d): d is number => d !== null);
  return { rightDiffDb, leftDiffDb, consistent: diffs.every((d) => d <= STEP_DB) };
}

function dropOf(value: number | null | undefined, best: number): number {
  return typeof value === 'number' ? value - best : Number.POSITIVE_INFINITY;
}

export function describeEar(label: string, thresholds: Thresholds): EarFinding {
  const values = HEARING_FREQUENCIES_HZ.map((hz) => thresholds[hz]).filter((v): v is number => typeof v === 'number');
  if (values.length === 0) {
    return { label, level: 'consult', text: `${label}: tidak ada nada yang terdengar pada volume tes. Bisa karena volume perangkat terlalu kecil atau pendengaran memang kurang. Ulangi dengan volume lebih besar, dan periksakan ke dokter THT bila tetap sama.` };
  }
  const best = Math.min(...values);
  const weakBands: string[] = [];
  let level = 'normal' as HearingLevel;
  for (const band of BANDS) {
    const drops = band.hz.map((hz) => dropOf(thresholds[hz], best));
    const worst = Math.max(...drops);
    if (worst >= WEAK_DB) {
      level = worstOf(level, worst >= CLEAR_DB ? 'consult' : 'monitor');
      weakBands.push(`nada ${band.name} (${band.hz[0]}–${band.hz[band.hz.length - 1]} Hz, ${band.example})`);
    }
  }
  if (best > -18) level = worstOf(level, 'monitor');
  if (weakBands.length === 0) {
    const quiet = best > -18 ? ' Namun nada terbaik pun baru terdengar pada volume cukup besar; bisa jadi volume perangkat terlalu kecil.' : '';
    return { label, level, text: `${label}: semua nada terdengar merata dengan baik.${quiet}` };
  }
  return { label, level, text: `${label}: ${weakBands.join(' dan ')} terdengar lebih lemah dibanding nada terbaik Anda.` };
}

function meanOf(thresholds: Thresholds): number | null {
  const v = HEARING_FREQUENCIES_HZ.map((hz) => thresholds[hz]).filter((x): x is number => typeof x === 'number');
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export function interpretHearing(summary: HughsonWestlakeSummary, consistency: HearingConsistency | null): HearingInterpretation {
  const right = describeEar('Telinga kanan', summary.rightThresholdRelDb);
  const left = describeEar('Telinga kiri', summary.leftThresholdRelDb);
  const notes: string[] = [];
  let level = worstOf(right.level, left.level);
  const rm = meanOf(summary.rightThresholdRelDb);
  const lm = meanOf(summary.leftThresholdRelDb);
  if (rm !== null && lm !== null && Math.abs(rm - lm) >= WEAK_DB) {
    level = worstOf(level, 'consult');
    notes.push('Telinga kanan dan kiri terdengar berbeda cukup jauh. Perbedaan satu sisi perlu diperiksa dokter, terutama bila muncul mendadak.');
  }
  const unreliable = summary.reliabilityGrade === 'low' || (consistency !== null && !consistency.consistent);
  if (unreliable) {
    level = worstOf(level, 'monitor');
    notes.push('Jawaban Anda kurang konsisten (ada jawaban "terdengar" saat hening, atau hasil pengulangan berbeda). Hasil ini kurang bisa dipercaya; ulangi di ruangan yang lebih sunyi.');
  } else if (consistency !== null) {
    notes.push('Pengulangan nada 1000 Hz memberi hasil yang sama, jadi jawaban Anda konsisten.');
  }
  const headline = level === 'normal'
    ? 'Tidak tampak penurunan pendengaran yang jelas pada tes ini.'
    : level === 'monitor'
      ? 'Ada tanda kecil yang perlu diperhatikan. Ulangi tes beberapa hari lagi.'
      : 'Ada tanda yang sebaiknya diperiksakan ke dokter THT.';
  return { level, headline, ears: [right, left], notes };
}
