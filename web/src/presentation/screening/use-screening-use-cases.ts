'use client';

import { useMemo } from 'react';
import type { IScreeningRepository } from '@/domain/repositories/screening-repository';
import { ScreeningRepositoryImpl } from '@/composition/screening';
import { EvaluateScreeningUseCase } from '@/domain/usecases/evaluate-screening';
import { GetNextScreeningQuestionUseCase } from '@/domain/usecases/get-next-screening-question';
import { GetScreeningModulesUseCase } from '@/domain/usecases/get-screening-modules';

export function useScreeningUseCases(repository?: IScreeningRepository) {
  const repo = useMemo(() => repository ?? new ScreeningRepositoryImpl(), [repository]);
  const getModulesUseCase = useMemo(() => new GetScreeningModulesUseCase(repo), [repo]);
  const getNextQuestionUseCase = useMemo(() => new GetNextScreeningQuestionUseCase(repo), [repo]);
  const evaluateUseCase = useMemo(() => new EvaluateScreeningUseCase(repo), [repo]);
  return { repo, getModulesUseCase, getNextQuestionUseCase, evaluateUseCase };
}
