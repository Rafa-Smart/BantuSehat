// Pure TypeScript adaptive Digits-in-Noise (DIN) engine inspired by WHO hearWHO.
// 12 Indonesian 3-digit triplets, 1-up 1-down SNR staircase (+6 to -12 dB rel), calibrated: false.

export const INDONESIAN_DIGIT_WORDS: Record<number, string> = {
  0: 'nol',
  1: 'satu',
  2: 'dua',
  3: 'tiga',
  4: 'empat',
  5: 'lima',
  6: 'enam',
  7: 'tujuh',
  8: 'delapan',
  9: 'sembilan',
};

export interface DinTrialRecord {
  trialNumber: number;
  targetTriplet: string;
  enteredTriplet: string;
  snrRelDb: number;
  correct: boolean;
}

export interface DinSummary {
  srtRelDb: number;
  indicativeScore0To100: number;
  trials: number;
  correctTriplets: number;
  band: 'good' | 'monitor' | 'refer_indicative';
  snrTrajectory: number[];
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

export class DigitsInNoiseSession {
  static readonly totalTrials = 12;
  static readonly minSnrDb = -12;
  static readonly maxSnrDb = 6;
  static readonly stepDb = 2;

  private readonly triplets: string[];
  private index = 0;
  private snrDb = 2;
  private readonly history: DinTrialRecord[] = [];

  constructor(seed = 101) {
    const rnd = createMulberry32(seed);
    this.triplets = [];
    for (let i = 0; i < DigitsInNoiseSession.totalTrials; i += 1) {
      const a = Math.floor(rnd() * 10);
      let b = Math.floor(rnd() * 10);
      while (b === a) b = Math.floor(rnd() * 10);
      let c = Math.floor(rnd() * 10);
      while (c === b) c = Math.floor(rnd() * 10);
      this.triplets.push(`${a}${b}${c}`);
    }
  }

  get isFinished(): boolean {
    return this.index >= DigitsInNoiseSession.totalTrials;
  }

  get currentTrialIndex(): number {
    return this.index;
  }

  get currentSnrDb(): number {
    return this.snrDb;
  }

  get currentTriplet(): string {
    return this.triplets[Math.min(this.index, DigitsInNoiseSession.totalTrials - 1)] ?? '371';
  }

  get currentNoiseAmplitude(): number {
    const diff = Math.min(
      1,
      Math.max(
        0,
        (DigitsInNoiseSession.maxSnrDb - this.snrDb) /
          (DigitsInNoiseSession.maxSnrDb - DigitsInNoiseSession.minSnrDb),
      ),
    );
    return Number((0.025 + diff * 0.22).toFixed(3));
  }

  spokenPhraseForCurrent(): string {
    return this.currentTriplet
      .split('')
      .map((ch) => INDONESIAN_DIGIT_WORDS[Number(ch)] ?? ch)
      .join(', ');
  }

  submitResponse(entered: string): boolean {
    if (this.isFinished) return false;
    const clean = entered.replace(/[^0-9]/g, '');
    const target = this.currentTriplet;
    const ok = clean === target;
    this.history.push({
      trialNumber: this.index + 1,
      targetTriplet: target,
      enteredTriplet: clean,
      snrRelDb: this.snrDb,
      correct: ok,
    });
    this.snrDb = Math.max(
      DigitsInNoiseSession.minSnrDb,
      Math.min(
        DigitsInNoiseSession.maxSnrDb,
        this.snrDb + (ok ? -DigitsInNoiseSession.stepDb : DigitsInNoiseSession.stepDb),
      ),
    );
    this.index += 1;
    return ok;
  }

  summarize(): DinSummary {
    const traj = this.history.map((r) => r.snrRelDb);
    const tail = traj.length >= 8 ? traj.slice(-8) : traj;
    const srtRelDb =
      tail.length === 0
        ? 0
        : Number((tail.reduce((a, b) => a + b, 0) / tail.length).toFixed(1));
    const correctTriplets = this.history.filter((r) => r.correct).length;
    const indicativeScore0To100 = Math.max(
      5,
      Math.min(
        100,
        Math.round(
          ((DigitsInNoiseSession.maxSnrDb - srtRelDb) /
            (DigitsInNoiseSession.maxSnrDb - DigitsInNoiseSession.minSnrDb)) *
            85 +
            12,
        ),
      ),
    );
    const band: DinSummary['band'] =
      srtRelDb <= -5 ? 'good' : srtRelDb <= -1 ? 'monitor' : 'refer_indicative';
    return {
      srtRelDb,
      indicativeScore0To100,
      trials: this.history.length,
      correctTriplets,
      band,
      snrTrajectory: traj,
    };
  }
}
