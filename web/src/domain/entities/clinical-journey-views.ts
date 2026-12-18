import type {
  ChatScreeningContext,
  ClinicalJourney,
  ScreeningAnsweredFact,
} from './clinical-journey';
import { getJourneyTabDisplayName } from './clinical-journey';

// Proyeksi journey untuk tampilan dan konteks chat (dipisah agar clinical-journey.ts tetap ringkas).

export function buildScreeningReturnHref(journey: ClinicalJourney): string {
  const screening = journey.screening;
  if (!screening) return '/app/skrining';
  if (screening.recordId) {
    return `/app/skrining?record=${encodeURIComponent(screening.recordId)}`;
  }
  return `/app/skrining?module=${encodeURIComponent(screening.moduleId)}&journey=${encodeURIComponent(journey.id)}`;
}

export function buildJourneySummaryText(journey: ClinicalJourney): string {
  const parts: string[] = [];
  if (journey.screening) {
    const s = journey.screening;
    parts.push(
      `Hasil Skrining ${s.moduleTitle}: risiko ${s.riskLevel.toUpperCase()} (skor ${s.score}) — ${s.summaryHighlight}`,
    );
  }
  for (const scan of journey.scans) {
    parts.push(`${getJourneyTabDisplayName(scan.tab)}: ${scan.highlight}`);
  }
  return parts.join('\n');
}

const DURATION_KEY_RE = /(durasi|duration|lama|sejak|onset|hari)/i;
const PAIN_KEY_RE = /(pain|nyeri|skala_nyeri)/i;

function parseDurationDaysFromAnswer(key: string, value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 365) {
    if (DURATION_KEY_RE.test(key)) return Math.round(value);
    return undefined;
  }
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return undefined;

  if (!DURATION_KEY_RE.test(key) && !trimmed.includes('hari') && !trimmed.includes('minggu')) {
    return undefined;
  }
  if (/baru|< ?1 ?hari|today|same_day/.test(trimmed)) return 0;
  if (/(lt_2_days|kurang dari 2 hari|1\s*[-–]\s*2\s*hari|1_2_days|< ?2)/.test(trimmed)) return 1;
  if (/(2\s*[-–]\s*3\s*hari|2_3_days)/.test(trimmed)) return 2;
  if (/(3\s*[-–]\s*6\s*hari|3_6_days|3\s*[-–]\s*5\s*hari)/.test(trimmed)) return 4;
  if (/(>=?\s*1\s*minggu|lebih dari 1 minggu|gt_7_days|>=?\s*7\s*hari)/.test(trimmed)) return 7;
  const numMatch = trimmed.match(/(\d+)\s*hari/);
  if (numMatch?.[1]) {
    const parsed = Number.parseInt(numMatch[1], 10);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 365) return parsed;
  }
  return undefined;
}

function parsePainScaleFromAnswer(key: string, value: unknown): number | undefined {
  if (!PAIN_KEY_RE.test(key)) return undefined;
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10) {
    return Math.round(value);
  }
  if (typeof value === 'string') {
    const numMatch = value.trim().match(/^(\d{1,2})$/);
    if (numMatch?.[1]) {
      const parsed = Number.parseInt(numMatch[1], 10);
      if (parsed >= 0 && parsed <= 10) return parsed;
    }
  }
  return undefined;
}

function formatAnswerSummary(value: unknown): string {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item).trim())
      .filter(Boolean)
      .join(', ');
  }
  if (typeof value === 'boolean') {
    return value ? 'Ya' : 'Tidak';
  }
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

export function extractScreeningFactsForChat(
  answers: Record<string, unknown>,
  questionLabels?: Record<string, string>,
): {
  answeredFacts: ScreeningAnsweredFact[];
  knownDurationDays?: number;
  knownPainScale?: number;
} {
  const answeredFacts: ScreeningAnsweredFact[] = [];
  let knownDurationDays: number | undefined;
  let knownPainScale: number | undefined;

  for (const [questionId, rawValue] of Object.entries(answers)) {
    const answerSummary = formatAnswerSummary(rawValue);
    if (!answerSummary) continue;

    answeredFacts.push({
      questionId,
      label: questionLabels?.[questionId],
      answerSummary: answerSummary.slice(0, 500),
    });

    if (knownDurationDays === undefined) {
      knownDurationDays = parseDurationDaysFromAnswer(questionId, rawValue);
    }
    if (knownPainScale === undefined) {
      knownPainScale = parsePainScaleFromAnswer(questionId, rawValue);
    }
  }

  return {
    answeredFacts,
    knownDurationDays,
    knownPainScale,
  };
}

export function buildScreeningContextForChat(
  journey: ClinicalJourney | null | undefined,
): ChatScreeningContext | undefined {
  if (!journey || journey.status !== 'active') {
    return undefined;
  }
  const s = journey.screening;
  const hasScans = journey.scans.length > 0;
  if (!s && !hasScans) {
    return undefined;
  }

  const scansPayload = hasScans
    ? journey.scans.map((scan) => ({
        tab: scan.tab,
        label: scan.highlight,
      }))
    : undefined;

  if (!s) {
    const isScannerOnly = journey.scans.every(
      (scan) => scan.tab === 'lab' || scan.tab === 'derma' || scan.tab === 'wound',
    );
    const latest = journey.scans[journey.scans.length - 1];
    const moduleId = latest?.tab ?? 'early_detection';
    return {
      contextType: isScannerOnly ? 'scanner' : 'early_detection',
      moduleId,
      moduleTitle: latest ? getJourneyTabDisplayName(latest.tab) : 'Deteksi Dini Mandiri',
      riskLevel: 'indicative',
      score: 0,
      summaryHighlight: buildJourneySummaryText(journey).slice(0, 600),
      redFlags: [],
      triggeredRules: [],
      answeredFacts: [],
      scans: scansPayload,
    };
  }

  return {
    contextType: hasScans ? 'mixed' : 'screening',
    moduleId: s.moduleId,
    moduleTitle: s.moduleTitle,
    riskLevel: s.riskLevel,
    score: s.score,
    summaryHighlight: s.summaryHighlight,
    recommendedScanTab: s.recommendedScanTab,
    knownDurationDays: s.knownDurationDays,
    knownPainScale: s.knownPainScale,
    redFlags: s.redFlags ?? s.fallbackSnapshot?.redFlags ?? [],
    triggeredRules: s.triggeredRules ?? [],
    answeredFacts: s.answeredFacts ?? [],
    scans: scansPayload,
  };
}
