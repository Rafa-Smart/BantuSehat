'use client';

import { useEffect, useMemo, useState } from 'react';
import { MedicineRecommendationRepositoryImpl } from '@/composition/recommendations';
import type { MedicineRecommendationResult } from '@/domain/entities/medicine-recommendation';
import { RecommendMedicinesUseCase } from '@/domain/usecases/recommend-medicines';

export type MedicineRecommendationState =
  | { status: 'loading' }
  | { status: 'ready'; result: MedicineRecommendationResult }
  | { status: 'error'; message: string };

/** Meminta rekomendasi untuk satu pertanyaan. Pemanggil memberi `key` per pertanyaan agar status mulai dari 'loading'. */
export function useMedicineRecommendations(question: string): MedicineRecommendationState {
  const useCase = useMemo(() => new RecommendMedicinesUseCase(new MedicineRecommendationRepositoryImpl()), []);
  const [state, setState] = useState<MedicineRecommendationState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    useCase.execute(question).then(
      (result) => {
        if (!cancelled) setState({ status: 'ready', result });
      },
      (err: unknown) => {
        if (!cancelled) {
          setState({
            status: 'error',
            message: err instanceof Error ? err.message : 'Rekomendasi obat belum dapat dimuat.',
          });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [question, useCase]);

  return state;
}
