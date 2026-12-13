'use client';

import { useEffect } from 'react';
import type { ScreeningModule, ScreeningRecord } from '@/domain/entities/screening';
import { createJourneyFromScreening } from '@/domain/entities/clinical-journey';
import {
  buildFallbackFromJourney,
  buildReopenedScreeningJourneyInput,
  resolveModuleForRecord,
  screeningRecordToEvaluation,
} from '@/domain/services/screening-flow';
import { readActiveJourney, writeActiveJourney } from '@/composition/journey';
import type { ScreeningSession } from './use-screening-session';
import type { useScreeningUseCases } from './use-screening-use-cases';
import type { StartModuleOptions } from './use-screening-start';

type RestoreSetters = Pick<
  ScreeningSession,
  | 'setSelectedModule'
  | 'setAnswers'
  | 'setHistory'
  | 'setEvaluation'
  | 'setCurrentQuestion'
  | 'setActiveJourneyId'
  | 'setRecordNotFound'
>;

/** Pulihkan hasil dari rekaman ?record=, snapshot jurnal, atau tandai tidak ditemukan. */
function restoreFromRecord(
  s: RestoreSetters,
  mods: ScreeningModule[],
  rec: ScreeningRecord | null,
) {
  if (rec) {
    const matchedMod = resolveModuleForRecord(mods, rec);
    const reopenedEval = screeningRecordToEvaluation(rec);
    s.setSelectedModule(matchedMod);
    s.setAnswers(rec.answers);
    s.setHistory(Object.keys(rec.answers));
    s.setEvaluation(reopenedEval);
    s.setCurrentQuestion(null);
    const existing = readActiveJourney();
    if (existing?.screening?.recordId === rec.id) {
      s.setActiveJourneyId(existing.id);
    } else {
      const journey = createJourneyFromScreening(
        buildReopenedScreeningJourneyInput(rec, matchedMod, reopenedEval),
      );
      writeActiveJourney(journey);
      s.setActiveJourneyId(journey.id);
    }
    return;
  }

  const activeJourney = readActiveJourney();
  const fallback = buildFallbackFromJourney(mods, activeJourney);
  if (activeJourney && fallback) {
    s.setSelectedModule(fallback.module);
    s.setEvaluation(fallback.evaluation);
    s.setCurrentQuestion(null);
    s.setActiveJourneyId(activeJourney.id);
    return;
  }

  s.setRecordNotFound(true);
}

interface LoaderParams {
  session: ScreeningSession;
  useCases: ReturnType<typeof useScreeningUseCases>;
  initialModuleId?: string;
  initialRecordId?: string;
  startModule: (mod: ScreeningModule, options?: StartModuleOptions) => Promise<void>;
}

/** Muat modul (dan rekaman tersimpan via ?record=) saat mount. */
export function useScreeningLoader({
  session, useCases, initialModuleId, initialRecordId, startModule,
}: LoaderParams) {
  const { repo, getModulesUseCase } = useCases;
  const {
    setIsLoading, setError, setRecordNotFound, setModules, setSelectedModule, setAnswers,
    setHistory, setEvaluation, setCurrentQuestion, setActiveJourneyId,
  } = session;

  useEffect(() => {
    let isMounted = true;
    async function load() {
      setIsLoading(true);
      setError(null);
      setRecordNotFound(false);
      try {
        const mods = await getModulesUseCase.execute();
        if (!isMounted) return;
        setModules(mods);

        if (initialRecordId) {
          const rec = await repo.getRecordDetail(initialRecordId);
          if (!isMounted) return;
          restoreFromRecord(
            { setSelectedModule, setAnswers, setHistory, setEvaluation, setCurrentQuestion, setActiveJourneyId, setRecordNotFound },
            mods,
            rec,
          );
          return;
        }

        if (initialModuleId) {
          const found = mods.find((m) => m.id === initialModuleId);
          if (found) {
            await startModule(found, { ignoreConflict: true });
          }
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Gagal memuat modul skrining.');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, [
    getModulesUseCase, initialModuleId, initialRecordId, repo, startModule,
    setIsLoading, setError, setRecordNotFound, setModules, setSelectedModule, setAnswers,
    setHistory, setEvaluation, setCurrentQuestion, setActiveJourneyId,
  ]);
}
