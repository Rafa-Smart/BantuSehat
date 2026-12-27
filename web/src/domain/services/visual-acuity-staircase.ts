// Pure TypeScript adaptive 1-up 2-down staircase engine for non-diagnostic visual acuity screening.
// Not the validated Peek Acuity application or the ETDRS chart.

export const VISUAL_ACUITY_LOGMAR_LADDER = [
  1.0, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.0, -0.1,
] as const;

export type AcuityDirection = 'up' | 'right' | 'down' | 'left';

export interface VisualAcuityTrialRecord {
  logMar: number;
  expectedDirection: AcuityDirection;
  responseDirection: AcuityDirection | null;
  correct: boolean;
}

export interface VisualAcuityEyeSummary {
  estimatedLogMar: number;
  snellenEquivalent: string;
  whoIndicativeBand: 'normal' | 'mild_reduction' | 'significant_reduction';
  trials: number;
  correct: number;
  unsureCount: number;
  reversals: number;
  reliabilityGrade: 'high' | 'medium' | 'low';
}

export class VisualAcuityStaircase {
  static readonly maxTrials = 24;
  static readonly targetReversals = 4;

  private levelIndex = 2; // 0.8 logMAR
  private coarsePhase = true;
  private consecutiveCorrect = 0;
  private lastStepDirection: -1 | 0 | 1 = 0;
  private floorErrors = 0;
  private ceilingPasses = 0;
  private reversalLogMars: number[] = [];
  private trialHistory: VisualAcuityTrialRecord[] = [];
  private finished = false;

  get currentLogMar(): number {
    return VISUAL_ACUITY_LOGMAR_LADDER[this.levelIndex] ?? 0.8;
  }

  /** Salinan riwayat percobaan (untuk lembar jawaban). */
  get trials(): readonly VisualAcuityTrialRecord[] {
    return [...this.trialHistory];
  }

  get trialCount(): number {
    return this.trialHistory.length;
  }

  get reversalCount(): number {
    return this.reversalLogMars.length;
  }

  get isFinished(): boolean {
    return this.finished;
  }

  get progressFraction(): number {
    if (this.finished) return 1;
    const byRev = this.reversalLogMars.length / VisualAcuityStaircase.targetReversals;
    const byTrial = this.trialHistory.length / 16;
    return Math.min(0.95, Math.max(0.05, Math.max(byRev, byTrial)));
  }

  recordResponse(
    expectedDirection: AcuityDirection,
    responseDirection: AcuityDirection | null,
  ): void {
    if (this.finished) return;
    const correct = responseDirection !== null && responseDirection === expectedDirection;
    const shownLogMar = this.currentLogMar;
    this.trialHistory.push({
      logMar: shownLogMar,
      expectedDirection,
      responseDirection,
      correct,
    });

    if (correct) {
      this.consecutiveCorrect += 1;
      this.floorErrors = 0;
      if (this.levelIndex === VISUAL_ACUITY_LOGMAR_LADDER.length - 1) {
        this.ceilingPasses += 1;
        if (this.ceilingPasses >= 2) {
          this.finished = true;
          return;
        }
      }
      if (this.coarsePhase) {
        this.moveLevel(2);
      } else if (this.consecutiveCorrect >= 2) {
        this.consecutiveCorrect = 0;
        this.moveLevel(1);
      }
    } else {
      this.coarsePhase = false;
      this.consecutiveCorrect = 0;
      this.ceilingPasses = 0;
      if (this.levelIndex === 0) {
        this.floorErrors += 1;
        if (this.floorErrors >= 2) {
          this.finished = true;
          return;
        }
      } else {
        this.moveLevel(-1);
      }
    }

    if (
      this.reversalLogMars.length >= VisualAcuityStaircase.targetReversals ||
      this.trialHistory.length >= VisualAcuityStaircase.maxTrials
    ) {
      this.finished = true;
    }
  }

  private moveLevel(delta: number): void {
    const stepDir: -1 | 1 = delta > 0 ? 1 : -1;
    if (this.lastStepDirection !== 0 && stepDir !== this.lastStepDirection) {
      this.reversalLogMars.push(this.currentLogMar);
    }
    this.lastStepDirection = stepDir;
    this.levelIndex = Math.max(
      0,
      Math.min(VISUAL_ACUITY_LOGMAR_LADDER.length - 1, this.levelIndex + delta),
    );
  }

  summarize(): VisualAcuityEyeSummary {
    const correctCount = this.trialHistory.filter((t) => t.correct).length;
    const unsureCount = this.trialHistory.filter((t) => t.responseDirection === null).length;

    let estLogMar: number;
    if (this.ceilingPasses >= 2) {
      estLogMar = VISUAL_ACUITY_LOGMAR_LADDER[VISUAL_ACUITY_LOGMAR_LADDER.length - 1] ?? -0.1;
    } else if (this.floorErrors >= 2) {
      estLogMar = VISUAL_ACUITY_LOGMAR_LADDER[0] ?? 1.0;
    } else if (this.reversalLogMars.length > 0) {
      const recent = this.reversalLogMars.slice(-4);
      estLogMar = recent.reduce((acc, v) => acc + v, 0) / recent.length;
    } else {
      estLogMar = this.currentLogMar;
    }
    estLogMar = Number(Math.max(-0.1, Math.min(1.0, estLogMar)).toFixed(2));

    const reliabilityGrade: VisualAcuityEyeSummary['reliabilityGrade'] =
      this.reversalLogMars.length >= 3 || this.ceilingPasses >= 2 || this.floorErrors >= 2
        ? 'high'
        : this.trialHistory.length >= 8
          ? 'medium'
          : 'low';

    return {
      estimatedLogMar: estLogMar,
      snellenEquivalent: logMarToSnellenMetric(estLogMar),
      whoIndicativeBand: classifyLogMarIndicative(estLogMar),
      trials: this.trialHistory.length,
      correct: correctCount,
      unsureCount,
      reversals: this.reversalLogMars.length,
      reliabilityGrade,
    };
  }
}

export function logMarToSnellenMetric(logMar: number): string {
  const denom = 6 * Math.pow(10, logMar);
  if (denom < 5.4) return '6/4.8';
  if (denom < 6.7) return '6/6';
  if (denom < 8.5) return '6/7.5';
  if (denom < 10.7) return '6/9.5';
  if (denom < 13.5) return '6/12';
  if (denom < 17.0) return '6/15';
  if (denom < 21.5) return '6/19';
  if (denom < 27.0) return '6/24';
  if (denom < 34.0) return '6/30';
  if (denom < 43.0) return '6/38';
  if (denom < 54.0) return '6/48';
  return '6/60';
}

export function classifyLogMarIndicative(
  logMar: number,
): 'normal' | 'mild_reduction' | 'significant_reduction' {
  // WHO ICD-11 (2018): mild impairment is worse than 6/12 (0.30 logMAR) up to 6/18 (0.48);
  // worse than 6/18 is moderate or more severe.
  if (logMar < 0.30) return 'normal';
  if (logMar < 0.48) return 'mild_reduction';
  return 'significant_reduction';
}
