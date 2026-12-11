// Skor murni per tugas kognitif (dipindah verbatim dari layar skrining kognitif).
import { computeIqrMs, computeMedianMs } from './cognitive-screening';

export type CognitiveReliabilityGrade = 'high' | 'medium' | 'low';

export interface PvtScore {
  median: number;
  iqr: number;
  lapses: number;
  rel: CognitiveReliabilityGrade;
}

export function scorePvt(nextSamples: readonly number[], pvtFalseStarts: number): PvtScore {
  const median = computeMedianMs(nextSamples);
  const iqr = computeIqrMs(nextSamples);
  const lapses = nextSamples.filter((v) => v >= 500).length;
  const rel: CognitiveReliabilityGrade =
    pvtFalseStarts >= 3 ? 'low' : pvtFalseStarts > 0 ? 'medium' : 'high';
  return { median, iqr, lapses, rel };
}

export interface RecallScore {
  freeHits: number;
  recogHits: number;
  falseAlarms: number;
  netRecognition: number;
  best: number;
  rel: CognitiveReliabilityGrade;
}

export function scoreRecall(
  targets: readonly string[],
  freeRecallInput: string,
  pickedWords: readonly string[],
  recallMathCorrect: number,
): RecallScore {
  const targetLower = new Set(targets.map((w) => w.toLowerCase()));
  const freeTokens = new Set(
    freeRecallInput
      .toLowerCase()
      .split(/[\s,;.\n]+/)
      .filter(Boolean),
  );
  const freeHits = [...freeTokens].filter((t) => targetLower.has(t)).length;
  const recogHits = pickedWords.filter((w) => targets.includes(w)).length;
  const falseAlarms = pickedWords.filter((w) => !targets.includes(w)).length;
  const netRecognition = Math.max(0, recogHits - falseAlarms);
  const best = Math.max(freeHits, netRecognition);
  const rel: CognitiveReliabilityGrade =
    falseAlarms >= 2 ? 'low' : recallMathCorrect >= 2 ? 'high' : 'medium';
  return { freeHits, recogHits, falseAlarms, netRecognition, best, rel };
}

export function trailElapsedMs(now: number, startMs: number): number {
  return Math.min(300000, Math.max(1000, now - startMs));
}

export interface TrailScore {
  ratioBA: number | null;
  rel: CognitiveReliabilityGrade;
  tmtNormal: boolean;
}

/** `lastTmtAMs` adalah durasi TMT-A terakhir SETELAH hasil bagian ini dicatat. */
export function scoreTrailMaking(
  elapsedMs: number,
  tmtIsPartB: boolean,
  lastTmtAMs: number | null,
  tmtErrors: number,
): TrailScore {
  const ratioBA =
    tmtIsPartB && lastTmtAMs
      ? Number((elapsedMs / lastTmtAMs).toFixed(2))
      : null;
  const rel: CognitiveReliabilityGrade = tmtErrors <= 4 ? 'high' : 'medium';
  const timeLimitMs = tmtIsPartB ? 150000 : 90000;
  const tmtNormal = tmtErrors <= 3 && elapsedMs <= timeLimitMs;
  return { ratioBA, rel, tmtNormal };
}

export function sdmtSegmentIndex(sdmtRemaining: number): 0 | 1 | 2 {
  const elapsed = 90 - sdmtRemaining;
  return elapsed < 30 ? 0 : elapsed < 60 ? 1 : 2;
}

export interface SdmtScore {
  acc: number;
  rel: CognitiveReliabilityGrade;
}

export function scoreSdmt(correct: number, attempts: number): SdmtScore {
  const acc = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
  const rel: CognitiveReliabilityGrade =
    acc >= 75 ? 'high' : acc >= 50 ? 'medium' : 'low';
  return { acc, rel };
}
