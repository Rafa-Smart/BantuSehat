'use client';

import { useCallback } from 'react';
import type { ScreeningModule } from '@/domain/entities/screening';
import { clearScreeningDraft, loadScreeningDraft, readActiveJourney } from '@/composition/journey';
import type { ScreeningSession } from './use-screening-session';
import type { useScreeningUseCases } from './use-screening-use-cases';
import { advanceScreening } from './screening-progress';

interface StartParams {
  session: ScreeningSession;
  useCases: ReturnType<typeof useScreeningUseCases>;
  initialModuleId?: string;
  resetHandshake: () => void;
}

export interface StartModuleOptions {
  resetDraft?: boolean;
  ignoreConflict?: boolean;
}

export function useScreeningStart({ session, useCases, initialModuleId, resetHandshake }: StartParams) {
  const { evaluateUseCase, getNextQuestionUseCase } = useCases;
  const {
    questionLabels, setConflictJourney, setRecordNotFound, setSelectedModule, setAnswers,
    setHistory, setEvaluation, setNumericInput, setSelectedMultiOptions, setIsLoading, setError,
    setCurrentQuestion, setQuestionLabels, setActiveJourneyId,
  } = session;

  return useCallback(
    async (mod: ScreeningModule, options?: StartModuleOptions) => {
      if (!options?.ignoreConflict) {
        const existingJourney = readActiveJourney();
        if (
          existingJourney?.screening &&
          existingJourney.screening.moduleId !== mod.id &&
          !initialModuleId
        ) {
          setConflictJourney({ existing: existingJourney, pendingModule: mod });
          return;
        }
      }

      setConflictJourney(null);
      setRecordNotFound(false);
      setSelectedModule(mod);

      let initialAnswers: Record<string, unknown> = {};
      let initialHistory: string[] = [];
      if (options?.resetDraft) {
        clearScreeningDraft(mod.id);
      } else {
        const draft = loadScreeningDraft(mod.id);
        if (draft) {
          initialAnswers = draft.answers;
          initialHistory = draft.history;
        }
      }

      setAnswers(initialAnswers);
      setHistory(initialHistory);
      setEvaluation(null);
      setNumericInput(1);
      setSelectedMultiOptions([]);
      resetHandshake();
      setIsLoading(true);
      setError(null);
      try {
        await advanceScreening(
          { getNextQuestionUseCase, evaluateUseCase, setEvaluation, setCurrentQuestion, setQuestionLabels, setActiveJourneyId },
          mod,
          initialAnswers,
          questionLabels,
        );
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Gagal memulai wawancara.');
      } finally {
        setIsLoading(false);
      }
    },
    [
      evaluateUseCase, getNextQuestionUseCase, initialModuleId, questionLabels, resetHandshake,
      setConflictJourney, setRecordNotFound, setSelectedModule, setAnswers, setHistory, setEvaluation,
      setNumericInput, setSelectedMultiOptions, setIsLoading, setError, setCurrentQuestion,
      setQuestionLabels, setActiveJourneyId,
    ],
  );
}
