'use client';

import { useSyncExternalStore } from 'react';
import type { ClinicalJourney } from '@/domain/entities/clinical-journey';
import {
  getActiveJourneySnapshot,
  getServerJourneySnapshot,
  subscribeJourneyChanges,
} from '@/data/journey/journey-storage';

/**
 * Langganan reaktif perjalanan klinis aktif yang menggunakan referensi snapshot ter-cache
 * agar useSyncExternalStore tidak pernah memicu infinite re-render loop.
 */
export function useActiveJourney(): ClinicalJourney | null {
  return useSyncExternalStore(
    subscribeJourneyChanges,
    getActiveJourneySnapshot,
    getServerJourneySnapshot,
  );
}
