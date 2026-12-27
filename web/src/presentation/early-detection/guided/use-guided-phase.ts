'use client';

import { useState } from 'react';
import { nextPhase, phaseSide, type GuidedPhase, type GuidedSide } from '@/domain/early-detection/guided-steps';

/** Fase tes per mata/tangan yang dijalankan sistem; pengguna hanya menekan "siap" dan "selesai". */
export function useGuidedPhase(initial: GuidedPhase = 'intro') {
  const [phase, setPhase] = useState<GuidedPhase>(initial);
  return {
    phase,
    /** Sisi yang sedang berjalan atau akan dimulai; kanan bila belum/selesai. */
    side: (phaseSide(phase) ?? 'right') as GuidedSide,
    eyeIndex: (phaseSide(phase) === 'left' ? 1 : 0) as 0 | 1,
    advance: () => setPhase((p) => nextPhase(p)),
    reset: () => setPhase(initial),
  };
}

export type GuidedPhaseState = ReturnType<typeof useGuidedPhase>;
