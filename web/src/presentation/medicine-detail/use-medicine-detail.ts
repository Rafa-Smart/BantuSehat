'use client';

import { useEffect, useMemo, useState } from 'react';
import { RadarRepositoryImpl } from '@/composition/radar';
import type { BpomMedicine } from '@/domain/entities/radar';
import { GetBpomMedicineDetailUseCase } from '@/domain/usecases/get-bpom-medicine-detail';

export type MedicineDetailState =
  | { status: 'loading' }
  | { status: 'ready'; medicine: BpomMedicine }
  | { status: 'error'; message: string };

/** Mengambil detail satu produk. Pemanggil memberi `key` per ref, sehingga status awal selalu 'loading'. */
export function useMedicineDetail(productRef: string): MedicineDetailState {
  const useCase = useMemo(() => new GetBpomMedicineDetailUseCase(new RadarRepositoryImpl()), []);
  const [state, setState] = useState<MedicineDetailState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    useCase.execute(productRef).then(
      (medicine) => {
        if (!cancelled) setState({ status: 'ready', medicine });
      },
      (err: unknown) => {
        if (!cancelled) {
          setState({
            status: 'error',
            message: err instanceof Error ? err.message : 'Detail obat tidak dapat dimuat.',
          });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [productRef, useCase]);

  return state;
}
