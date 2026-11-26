export type JourneyScanTab = 'lab' | 'derma' | 'wound';

export interface ScreeningAnsweredFact {
  readonly questionId: string;
  readonly label?: string;
  readonly answerSummary: string;
}

export interface ChatScreeningContext {
  readonly moduleId: string;
  readonly moduleTitle: string;
  readonly riskLevel: string;
  readonly score: number;
  readonly summaryHighlight: string;
  readonly recommendedScanTab?: JourneyScanTab;
  readonly knownDurationDays?: number;
  readonly knownPainScale?: number;
  readonly redFlags: readonly string[];
  readonly triggeredRules: readonly string[];
  readonly answeredFacts: readonly ScreeningAnsweredFact[];
}

export interface ScreeningJourneyRef {
  readonly recordId?: string;
  readonly moduleId: string;
  readonly moduleTitle: string;
  readonly riskLevel: 'low' | 'medium' | 'high' | 'emergency';
  readonly score: number;
  readonly summaryHighlight: string;
  readonly recommendedScanTab?: JourneyScanTab;
  readonly completedAt: string;
  readonly knownDurationDays?: number;
  readonly knownPainScale?: number;
  readonly redFlags?: readonly string[];
  readonly triggeredRules?: readonly string[];
  readonly answeredFacts?: readonly ScreeningAnsweredFact[];
  readonly fallbackSnapshot?: {
    readonly title: string;
    readonly summary: string;
    readonly nextSteps: readonly string[];
    readonly redFlags: readonly string[];
    readonly handoffTriggers: readonly string[];
  };
}

export interface ScanJourneyRef {
  readonly tab: JourneyScanTab;
  readonly recordIds: readonly string[];
  readonly highlight: string;
  readonly completedAt: string;
}

export interface ClinicalJourney {
  readonly id: string;
  readonly status: 'active' | 'completed' | 'dismissed';
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly expiresAt: string;
  readonly screening?: ScreeningJourneyRef;
  readonly scans: readonly ScanJourneyRef[];
  readonly chatConsultationId?: string;
}

export const JOURNEY_TTL_MS = 48 * 60 * 60 * 1000;

export function sanitizeInternalAppHref(href: string | null | undefined): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (!trimmed.startsWith('/app/')) return null;
  if (trimmed.includes('//') || trimmed.includes('\\')) return null;
  return trimmed;
}

export function pickRecommendedScanTab(
  handoffTriggers: readonly string[],
): JourneyScanTab | undefined {
  if (handoffTriggers.includes('lab')) return 'lab';
  if (handoffTriggers.includes('derma')) return 'derma';
  if (handoffTriggers.includes('wound')) return 'wound';
  return undefined;
}

export function isJourneyExpired(
  journey: ClinicalJourney,
  nowMs: number = Date.now(),
): boolean {
  const expiresMs = Date.parse(journey.expiresAt);
  if (Number.isNaN(expiresMs)) return true;
  return nowMs >= expiresMs;
}

export interface CreateJourneyScreeningInput {
  readonly recordId?: string;
  readonly moduleId: string;
  readonly moduleTitle: string;
  readonly riskLevel: 'low' | 'medium' | 'high' | 'emergency';
  readonly score: number;
  readonly summaryHighlight: string;
  readonly handoffTriggers: readonly string[];
  readonly knownDurationDays?: number;
  readonly knownPainScale?: number;
  readonly redFlags?: readonly string[];
  readonly triggeredRules?: readonly string[];
  readonly answeredFacts?: readonly ScreeningAnsweredFact[];
  readonly fallbackSnapshot?: ScreeningJourneyRef['fallbackSnapshot'];
}

export function createJourneyFromScreening(
  input: CreateJourneyScreeningInput,
  now: Date = new Date(),
): ClinicalJourney {
  const iso = now.toISOString();
  const expiresIso = new Date(now.getTime() + JOURNEY_TTL_MS).toISOString();
  return {
    id: `jrn-${now.getTime()}-${input.moduleId}`,
    status: 'active',
    createdAt: iso,
    updatedAt: iso,
    expiresAt: expiresIso,
    screening: {
      recordId: input.recordId,
      moduleId: input.moduleId,
      moduleTitle: input.moduleTitle,
      riskLevel: input.riskLevel,
      score: input.score,
      summaryHighlight: input.summaryHighlight,
      recommendedScanTab: pickRecommendedScanTab(input.handoffTriggers),
      completedAt: iso,
      knownDurationDays: input.knownDurationDays,
      knownPainScale: input.knownPainScale,
      redFlags: input.redFlags ? [...input.redFlags] : undefined,
      triggeredRules: input.triggeredRules ? [...input.triggeredRules] : undefined,
      answeredFacts: input.answeredFacts ? [...input.answeredFacts] : undefined,
      fallbackSnapshot: input.fallbackSnapshot,
    },
    scans: [],
  };
}

export function appendScanToJourney(
  journey: ClinicalJourney,
  scan: {
    readonly tab: JourneyScanTab;
    readonly recordIds: readonly string[];
    readonly highlight: string;
  },
  now: Date = new Date(),
): ClinicalJourney {
  const iso = now.toISOString();
  const expiresIso = new Date(now.getTime() + JOURNEY_TTL_MS).toISOString();
  const nextScans = [
    ...journey.scans.filter((s) => s.tab !== scan.tab),
    {
      tab: scan.tab,
      recordIds: [...scan.recordIds],
      highlight: scan.highlight,
      completedAt: iso,
    },
  ];
  return {
    ...journey,
    status: 'active',
    updatedAt: iso,
    expiresAt: expiresIso,
    scans: nextScans,
  };
}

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
    const tabName = scan.tab === 'lab' ? 'LabScan' : scan.tab === 'derma' ? 'DermaScan' : 'WoundScan';
    parts.push(`${tabName}: ${scan.highlight}`);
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
  const s = journey?.screening;
  if (!journey || journey.status !== 'active' || !s) {
    return undefined;
  }

  return {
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
  };
}
