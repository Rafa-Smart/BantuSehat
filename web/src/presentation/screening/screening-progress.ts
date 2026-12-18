import type { ScreeningEvaluation, ScreeningModule, ScreeningQuestion } from '@/domain/entities/screening';
import { carryOverJourneyContext, createJourneyFromScreening } from '@/domain/entities/clinical-journey';
import { buildCompletedScreeningJourneyInput } from '@/domain/services/screening-flow';
import { clearScreeningDraft, readActiveJourney, writeActiveJourney } from '@/composition/journey';
import type { EvaluateScreeningUseCase } from '@/domain/usecases/evaluate-screening';
import type { GetNextScreeningQuestionUseCase } from '@/domain/usecases/get-next-screening-question';

type Setter<T> = (value: T | ((prev: T) => T)) => void;

export interface ScreeningProgressDeps {
  getNextQuestionUseCase: GetNextScreeningQuestionUseCase;
  evaluateUseCase: EvaluateScreeningUseCase;
  setEvaluation: Setter<ScreeningEvaluation | null>;
  setCurrentQuestion: Setter<ScreeningQuestion | null>;
  setQuestionLabels: Setter<Record<string, string>>;
  setActiveJourneyId: Setter<string | null>;
}

export function recordEvaluationJourney(
  mod: ScreeningModule,
  evalResult: ScreeningEvaluation,
  usedAnswers: Record<string, unknown>,
  labels: Record<string, string>,
  setActiveJourneyId: Setter<string | null>,
) {
  const journey = carryOverJourneyContext(
    readActiveJourney(),
    createJourneyFromScreening(buildCompletedScreeningJourneyInput(mod, evalResult, usedAnswers, labels)),
  );
  writeActiveJourney(journey);
  setActiveJourneyId(journey.id);
  if (evalResult.recordId && typeof window !== 'undefined') {
    window.history.replaceState(
      null,
      '',
      `/app/skrining?record=${encodeURIComponent(evalResult.recordId)}`,
    );
  }
}

/** Ambil pertanyaan berikutnya; bila sudah lengkap, evaluasi dan catat jurnal. */
export async function advanceScreening(
  deps: ScreeningProgressDeps,
  mod: ScreeningModule,
  usedAnswers: Record<string, unknown>,
  labels: Record<string, string>,
) {
  const next = await deps.getNextQuestionUseCase.execute(mod.id, usedAnswers);
  if (next.isComplete || !next.question) {
    const evalResult = await deps.evaluateUseCase.execute(mod.id, usedAnswers);
    clearScreeningDraft(mod.id);
    deps.setEvaluation(evalResult);
    deps.setCurrentQuestion(null);
    recordEvaluationJourney(mod, evalResult, usedAnswers, labels, deps.setActiveJourneyId);
  } else {
    const question = next.question;
    deps.setQuestionLabels((prev) => ({
      ...prev,
      [question.id]: question.textDoctorStyle,
    }));
    deps.setCurrentQuestion(question);
  }
}
