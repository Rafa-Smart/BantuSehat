import type {
  ScreeningEvaluation,
  ScreeningModule,
  ScreeningRecord,
} from '../entities/screening';
import { type CreateJourneyScreeningInput, type ClinicalJourney, type JourneyScanTab } from '../entities/clinical-journey';
import { extractScreeningFactsForChat } from '../entities/clinical-journey-views';

export const MILD_SCREENING_MODULE_IDS: ReadonlySet<string> = new Set([
  'common_cold',
  'dyspepsia',
  'diarrhea',
  'tension_headache',
  'skin_allergy',
]);

export function buildScanHandoffHref(
  tab: JourneyScanTab,
  recordId?: string,
  journeyId?: string,
): string {
  const params = new URLSearchParams();
  params.set('tab', tab);
  params.set('from', 'screening');
  if (recordId && recordId.trim().length > 0) {
    params.set('record', recordId.trim());
  }
  if (journeyId && journeyId.trim().length > 0) {
    params.set('journey', journeyId.trim());
  }
  return `/app/scan?${params.toString()}`;
}

export function screeningRecordToEvaluation(rec: ScreeningRecord): ScreeningEvaluation {
  return {
    recordId: rec.id,
    moduleId: rec.moduleId,
    riskLevel: rec.riskLevel,
    score: rec.score,
    title: rec.title,
    summary: rec.summary,
    triggeredRules: rec.triggeredRules,
    redFlags: rec.redFlags,
    handoffTriggers: rec.handoffTriggers,
    nextSteps: rec.nextSteps,
  };
}

/** Input jurnal untuk evaluasi yang baru selesai (menyertakan snapshot cadangan). */
export function buildCompletedScreeningJourneyInput(
  mod: ScreeningModule,
  evalResult: ScreeningEvaluation,
  usedAnswers: Record<string, unknown>,
  labels: Record<string, string>,
): CreateJourneyScreeningInput {
  const facts = extractScreeningFactsForChat(usedAnswers, labels);
  return {
    recordId: evalResult.recordId,
    moduleId: mod.id,
    moduleTitle: mod.title,
    riskLevel: evalResult.riskLevel,
    score: evalResult.score,
    summaryHighlight: evalResult.summary || evalResult.title,
    handoffTriggers: evalResult.handoffTriggers,
    knownDurationDays: facts.knownDurationDays,
    knownPainScale: facts.knownPainScale,
    redFlags: evalResult.redFlags,
    triggeredRules: evalResult.triggeredRules.map((r) => r.description),
    answeredFacts: facts.answeredFacts,
    fallbackSnapshot: {
      title: evalResult.title,
      summary: evalResult.summary,
      nextSteps: evalResult.nextSteps,
      redFlags: evalResult.redFlags,
      handoffTriggers: evalResult.handoffTriggers,
    },
  };
}

/** Input jurnal untuk rekaman riwayat yang dibuka ulang (tanpa snapshot cadangan). */
export function buildReopenedScreeningJourneyInput(
  rec: ScreeningRecord,
  matchedMod: ScreeningModule,
  reopenedEval: ScreeningEvaluation,
): CreateJourneyScreeningInput {
  const facts = extractScreeningFactsForChat(rec.answers);
  return {
    recordId: rec.id,
    moduleId: matchedMod.id,
    moduleTitle: matchedMod.title,
    riskLevel: reopenedEval.riskLevel,
    score: reopenedEval.score,
    summaryHighlight: reopenedEval.summary || reopenedEval.title,
    handoffTriggers: reopenedEval.handoffTriggers,
    knownDurationDays: facts.knownDurationDays,
    knownPainScale: facts.knownPainScale,
    redFlags: reopenedEval.redFlags,
    triggeredRules: reopenedEval.triggeredRules.map((r) => r.description),
    answeredFacts: facts.answeredFacts,
  };
}

export function resolveModuleForRecord(
  mods: readonly ScreeningModule[],
  rec: ScreeningRecord,
): ScreeningModule {
  return (
    mods.find((m) => m.id === rec.moduleId) ?? {
      id: rec.moduleId,
      title: rec.moduleTitle || rec.moduleId,
      description: rec.summary,
      category: rec.category,
      iconName: 'health',
      targetCondition: rec.moduleTitle || rec.moduleId,
    }
  );
}

export interface JourneyFallbackScreening {
  readonly module: ScreeningModule;
  readonly evaluation: ScreeningEvaluation;
}

/** Bangun modul + evaluasi dari snapshot cadangan jurnal aktif; null bila tidak ada. */
export function buildFallbackFromJourney(
  mods: readonly ScreeningModule[],
  activeJourney: ClinicalJourney | null,
): JourneyFallbackScreening | null {
  const snap = activeJourney?.screening?.fallbackSnapshot;
  if (!activeJourney?.screening || !snap) return null;
  const s = activeJourney.screening;
  const fallbackMod: ScreeningModule = mods.find((m) => m.id === s.moduleId) ?? {
    id: s.moduleId,
    title: s.moduleTitle,
    description: s.summaryHighlight,
    category: 'mild',
    iconName: 'health',
    targetCondition: s.moduleTitle,
  };
  return {
    module: fallbackMod,
    evaluation: {
      recordId: s.recordId,
      moduleId: s.moduleId,
      riskLevel: s.riskLevel,
      score: s.score,
      title: snap.title,
      summary: snap.summary,
      triggeredRules: [],
      redFlags: [...snap.redFlags],
      handoffTriggers: [...snap.handoffTriggers],
      nextSteps: [...snap.nextSteps],
    },
  };
}

/** Prompt awal obrolan Dokter AI dari hasil skrining, sudah di-encode untuk query string. */
export function buildScreeningPrefillQuery(
  moduleTitle: string,
  evaluation: ScreeningEvaluation,
): string {
  const isEmergency = evaluation.riskLevel === 'emergency';
  return encodeURIComponent(
    `Halo Dokter AI, saya baru saja melakukan skrining mandiri ${moduleTitle} dengan hasil ${evaluation.title} (${evaluation.riskLevel.toUpperCase()}, Skor: ${evaluation.score}). Gejala/faktor pemicu: ${evaluation.triggeredRules.map((r) => r.description).join(', ')}. ${
      isEmergency
        ? 'Mohon saran pendamping sambil saya mencari bantuan medis darurat.'
        : 'Mohon evaluasi klinis dan langkah berikutnya.'
    }`,
  );
}

const NONE_VALUE = 'none';

/** Memilih "tidak ada" membatalkan pilihan lain, dan memilih gejala membatalkan "tidak ada". */
export function toggleMultiValue(selected: string[], value: string): string[] {
  if (selected.includes(value)) return selected.filter((v) => v !== value);
  if (value === NONE_VALUE) return [NONE_VALUE];
  return [...selected.filter((v) => v !== NONE_VALUE), value];
}
