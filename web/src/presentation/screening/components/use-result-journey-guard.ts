'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearActiveJourney } from '@/composition/journey';
import { useActiveJourney } from '../../journey/use-active-journey';
import type { ResultGuardTarget } from './screening-result-actions';

/** Router, jurnal aktif, dan modal penjaga konteks jurnal untuk layar hasil. */
export function useResultJourneyGuard() {
  const router = useRouter();
  const activeJourney = useActiveJourney();
  const [pendingGuard, setPendingGuard] = useState<ResultGuardTarget | null>(null);

  const continueContext = () => {
    if (!pendingGuard) return;
    const target = pendingGuard.continueHref;
    setPendingGuard(null);
    router.push(target);
  };

  const startFresh = () => {
    if (!pendingGuard) return;
    const target = pendingGuard.freshHref;
    clearActiveJourney();
    setPendingGuard(null);
    router.push(target);
  };

  const cancel = () => setPendingGuard(null);

  return { activeJourney, pendingGuard, setPendingGuard, continueContext, startFresh, cancel };
}
