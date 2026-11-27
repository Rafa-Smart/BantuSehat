export const CONTRAST_LOG_CS_LEVELS = [
  0.0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2, 1.35, 1.5, 1.65, 1.8, 1.95,
] as const;

export function contrastGrayChannel(logCs: number): number {
  const clamped = Math.min(2.2, Math.max(0, logCs));
  const weberContrast = Math.pow(10, -clamped);
  const channel = Math.round(255 * (1 - weberContrast));
  return Math.min(254, Math.max(0, channel));
}

export const JAEGER_HEIGHTS_MM: Record<number, number> = {
  14: 3.1,
  10: 2.3,
  7: 1.8,
  5: 1.4,
  3: 1.1,
  2: 0.9,
  1: 0.7,
};

export const JAEGER_LEVELS = [14, 10, 7, 5, 3, 2, 1] as const;

export function jaegerFontSizePx(jLevel: number, pixelsPerMm: number): number {
  const mm = JAEGER_HEIGHTS_MM[jLevel] ?? 1.4;
  return Math.max(9, mm * pixelsPerMm * 1.45);
}

export type VisionQuadrant = 'upper_left' | 'upper_right' | 'lower_left' | 'lower_right';

export interface VisualFieldTrial {
  quadrant: VisionQuadrant;
  seen: boolean;
  rtMs: number | null;
}

export interface VisualFieldSummary {
  totalTrials: number;
  missedCount: number;
  missedByQuadrant: Record<VisionQuadrant, number>;
  medianRtMs: number | null;
  falsePositives: number;
}

export function summarizeVisualField(
  trials: readonly VisualFieldTrial[],
  falsePositives: number,
): VisualFieldSummary {
  const missedByQuadrant: Record<VisionQuadrant, number> = {
    upper_left: 0,
    upper_right: 0,
    lower_left: 0,
    lower_right: 0,
  };
  const rts: number[] = [];
  let missedCount = 0;

  for (const t of trials) {
    if (!t.seen) {
      missedCount += 1;
      missedByQuadrant[t.quadrant] = (missedByQuadrant[t.quadrant] ?? 0) + 1;
    } else if (t.rtMs !== null) {
      rts.push(t.rtMs);
    }
  }

  rts.sort((a, b) => a - b);
  let medianRtMs: number | null = null;
  if (rts.length > 0) {
    const mid = Math.floor(rts.length / 2);
    const val = rts[mid];
    if (val !== undefined) {
      medianRtMs = val;
    }
  }

  return {
    totalTrials: trials.length,
    missedCount,
    missedByQuadrant,
    medianRtMs,
    falsePositives,
  };
}
