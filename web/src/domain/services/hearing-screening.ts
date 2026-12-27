import { createMulberry32 } from './seeded-random';
// Pure TypeScript Modified Hughson-Westlake pure-tone screening engine (uncalibrated).
// Synchronized with mobile Dart engine (7 logarithmic steps, down-2/up-1, silent catch trials).

export const HEARING_FREQUENCIES_HZ = [250, 500, 1000, 2000, 4000, 6000, 8000] as const;

export const HEARING_RELATIVE_LEVELS = [
  0.006, 0.012, 0.024, 0.048, 0.095, 0.19, 0.36,
] as const;

export const HEARING_RELATIVE_DB_STEPS = [-36, -30, -24, -18, -12, -6, 0] as const;

export interface HughsonWestlakePrompt {
  ear: 'right' | 'left';
  frequencyHz: number;
  levelIndex: number;
  relativeDb: number;
  amplitude: number;
  isCatchTrial: boolean;
}

/** Satu respons pasien pada satu nada (atau nada kosong/kontrol). */
export interface HughsonWestlakeResponse {
  ear: 'right' | 'left';
  frequencyHz: number;
  relativeDb: number;
  heard: boolean;
  isCatchTrial: boolean;
}

export interface HughsonWestlakeSummary {
  rightHeardHz: number[];
  leftHeardHz: number[];
  rightThresholdRelDb: Record<number, number | null>;
  leftThresholdRelDb: Record<number, number | null>;
  catchTrialsTotal: number;
  catchFalsePositives: number;
  falsePositiveRate: number;
  asymmetricAlert: boolean;
  reliabilityGrade: 'high' | 'medium' | 'low';
}


export class HughsonWestlakeEngine {
  readonly frequencies: readonly number[];
  private readonly rnd: () => number;
  private earIdx = 0; // 0 right, 1 left, 2 complete
  private freqIdx = 0;
  private levelIdx = 4; // -12 dB rel
  private lastWasUp = false;
  private trialsAtCurrentFreq = 0;
  private floorHeardCount = 0;
  private ceilingMissCount = 0;
  private ascendingHeardCounts: Record<number, number> = {};
  private totalPromptsIssued = 0;
  private currentIsCatch = false;
  private readonly responseLog: HughsonWestlakeResponse[] = [];
  private catchTotal = 0;
  private catchFp = 0;
  private rightThresholds: Record<number, number | null> = {};
  private leftThresholds: Record<number, number | null> = {};

  constructor(frequencies: readonly number[] = HEARING_FREQUENCIES_HZ, seed = 42) {
    this.frequencies = frequencies;
    this.rnd = createMulberry32(seed);
  }

  get isFinished(): boolean {
    return this.earIdx >= 2;
  }

  get earIndex(): number {
    return this.earIdx;
  }

  get freqIndex(): number {
    return this.freqIdx;
  }

  get progressFraction(): number {
    if (this.isFinished) return 1;
    const total = this.frequencies.length * 2;
    const done = this.earIdx * this.frequencies.length + this.freqIdx;
    return Math.min(0.98, Math.max(0.02, done / total));
  }

  get currentPrompt(): HughsonWestlakePrompt {
    const ear = this.earIdx === 0 ? 'right' : 'left';
    const hz = this.frequencies[Math.min(this.freqIdx, this.frequencies.length - 1)] ?? 1000;
    const idx = Math.max(0, Math.min(HEARING_RELATIVE_LEVELS.length - 1, this.levelIdx));
    return {
      ear,
      frequencyHz: hz,
      levelIndex: idx,
      relativeDb: HEARING_RELATIVE_DB_STEPS[idx] ?? -12,
      amplitude: this.currentIsCatch ? 0 : (HEARING_RELATIVE_LEVELS[idx] ?? 0.095),
      isCatchTrial: this.currentIsCatch,
    };
  }

  /** Salinan seluruh respons pasien, berurutan. */
  get responses(): readonly HughsonWestlakeResponse[] {
    return [...this.responseLog];
  }

  recordResponse(heard: boolean): void {
    if (this.isFinished) return;
    const prompt = this.currentPrompt;
    this.responseLog.push({ ear: prompt.ear, frequencyHz: prompt.frequencyHz, relativeDb: prompt.relativeDb, heard, isCatchTrial: prompt.isCatchTrial });
    this.totalPromptsIssued += 1;

    if (this.currentIsCatch) {
      this.catchTotal += 1;
      if (heard) this.catchFp += 1;
      this.currentIsCatch = false;
      return;
    }

    this.trialsAtCurrentFreq += 1;
    const hz = this.frequencies[this.freqIdx] ?? 1000;

    if (heard) {
      this.ceilingMissCount = 0;
      if (this.lastWasUp) {
        const nextCount = (this.ascendingHeardCounts[this.levelIdx] ?? 0) + 1;
        this.ascendingHeardCounts[this.levelIdx] = nextCount;
        if (nextCount >= 2) {
          this.commitFrequencyThreshold(hz, HEARING_RELATIVE_DB_STEPS[this.levelIdx] ?? -12);
          return;
        }
      }
      if (this.levelIdx === 0) {
        this.floorHeardCount += 1;
        if (this.floorHeardCount >= 2) {
          this.commitFrequencyThreshold(hz, HEARING_RELATIVE_DB_STEPS[0] ?? -36);
          return;
        }
      } else {
        this.levelIdx = Math.max(0, this.levelIdx - 2);
      }
      this.lastWasUp = false;
    } else {
      this.floorHeardCount = 0;
      if (this.levelIdx === HEARING_RELATIVE_LEVELS.length - 1) {
        this.ceilingMissCount += 1;
        if (this.ceilingMissCount >= 2) {
          this.commitFrequencyThreshold(hz, null);
          return;
        }
      } else {
        this.levelIdx = Math.min(HEARING_RELATIVE_LEVELS.length - 1, this.levelIdx + 1);
        this.lastWasUp = true;
      }
    }

    if (this.trialsAtCurrentFreq >= 8) {
      const ascKeys = Object.keys(this.ascendingHeardCounts).map(Number);
      const bestAscIdx =
        ascKeys.length > 0 ? Math.min(...ascKeys) : heard ? this.levelIdx : null;
      this.commitFrequencyThreshold(
        hz,
        bestAscIdx === null ? null : (HEARING_RELATIVE_DB_STEPS[bestAscIdx] ?? null),
      );
      return;
    }

    if (this.totalPromptsIssued >= 3 && this.trialsAtCurrentFreq >= 1 && Math.floor(this.rnd() * 5) === 0) {
      this.currentIsCatch = true;
    }
  }

  private commitFrequencyThreshold(hz: number, thresholdRelDb: number | null): void {
    if (this.earIdx === 0) {
      this.rightThresholds[hz] = thresholdRelDb;
    } else {
      this.leftThresholds[hz] = thresholdRelDb;
    }
    this.levelIdx = 4;
    this.lastWasUp = false;
    this.trialsAtCurrentFreq = 0;
    this.floorHeardCount = 0;
    this.ceilingMissCount = 0;
    this.ascendingHeardCounts = {};
    this.currentIsCatch = false;

    if (this.freqIdx + 1 < this.frequencies.length) {
      this.freqIdx += 1;
    } else if (this.earIdx === 0) {
      this.earIdx = 1;
      this.freqIdx = 0;
    } else {
      this.earIdx = 2;
    }
  }

  summarize(): HughsonWestlakeSummary {
    const rightHeardHz: number[] = [];
    const leftHeardHz: number[] = [];
    const rightVals: number[] = [];
    const leftVals: number[] = [];

    for (const hz of this.frequencies) {
      const r = this.rightThresholds[hz];
      const l = this.leftThresholds[hz];
      if (typeof r === 'number') {
        rightHeardHz.push(hz);
        rightVals.push(r);
      }
      if (typeof l === 'number') {
        leftHeardHz.push(hz);
        leftVals.push(l);
      }
    }

    let asymmetricAlert = false;
    if (rightVals.length > 0 && leftVals.length > 0) {
      const rMean = rightVals.reduce((a, b) => a + b, 0) / rightVals.length;
      const lMean = leftVals.reduce((a, b) => a + b, 0) / leftVals.length;
      if (Math.abs(rMean - lMean) >= 12) asymmetricAlert = true;
    } else if (Math.abs(rightHeardHz.length - leftHeardHz.length) >= 2) {
      asymmetricAlert = true;
    }

    const fpRate = this.catchTotal > 0 ? this.catchFp / this.catchTotal : 0;
    const reliabilityGrade: HughsonWestlakeSummary['reliabilityGrade'] =
      this.catchTotal === 0 ? 'medium' : this.catchFp === 0 ? 'high' : fpRate <= 0.25 ? 'medium' : 'low';

    return {
      rightHeardHz,
      leftHeardHz,
      rightThresholdRelDb: { ...this.rightThresholds },
      leftThresholdRelDb: { ...this.leftThresholds },
      catchTrialsTotal: this.catchTotal,
      catchFalsePositives: this.catchFp,
      falsePositiveRate: Number(fpRate.toFixed(2)),
      asymmetricAlert,
      reliabilityGrade,
    };
  }
}

export function summarizeHearingOutcome(
  rightHeardHz: readonly number[],
  leftHeardHz: readonly number[],
  asymmetricAlert = false,
): string {
  const totalExpected = HEARING_FREQUENCIES_HZ.length * 2;
  const totalHeard = rightHeardHz.length + leftHeardHz.length;
  const asymNote = asymmetricAlert
    ? ' Ada perbedaan yang cukup jelas antara pendengaran telinga kanan dan kiri.'
    : '';
  if (totalHeard === totalExpected && !asymmetricAlert) {
    return 'Semua nada tes (250–8000 Hz) terdengar di kedua telinga pada volume yang wajar. Ini tes awal, bukan tes pendengaran resmi (audiometri) dengan alat terkalibrasi.';
  }
  if (totalHeard >= totalExpected - 2 && !asymmetricAlert) {
    return `Sebagian besar nada terdengar (${totalHeard}/${totalExpected} nada). Jika Anda merasa pendengaran menurun, periksakan ke puskesmas atau dokter THT.`;
  }
  return `Beberapa nada tidak terdengar pada volume yang wajar (${totalHeard}/${totalExpected}).${asymNote} Sebaiknya periksakan ke dokter THT untuk tes pendengaran resmi (audiometri).`;
}
