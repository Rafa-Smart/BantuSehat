'use client';

import { useEffect, useState } from 'react';
import { ScreeningRepositoryImpl } from '@/composition/screening';
import type { ScreeningExplanation } from '@/domain/screening/screening-explanation';

export interface ScreeningExplanationState {
  data: ScreeningExplanation | null;
  loading: boolean;
}

/** Ambil penjelasan awam sekali per hasil; bila gagal, halaman tetap menampilkan hasil sistem. */
export function useScreeningExplanation(moduleId: string, answers: Record<string, unknown>): ScreeningExplanationState {
  const [state, setState] = useState<ScreeningExplanationState>({ data: null, loading: true });
  const key = JSON.stringify(answers);
  useEffect(() => {
    let alive = true;
    setState({ data: null, loading: true });
    new ScreeningRepositoryImpl().explain(moduleId, JSON.parse(key) as Record<string, unknown>)
      .then((data) => alive && setState({ data, loading: false }))
      .catch(() => alive && setState({ data: null, loading: false }));
    return () => {
      alive = false;
    };
  }, [moduleId, key]);
  return state;
}
