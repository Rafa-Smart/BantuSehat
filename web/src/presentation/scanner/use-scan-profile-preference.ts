'use client';

import { useCallback, useSyncExternalStore } from 'react';
import {
  readScanProfilePreference,
  subscribeScanProfilePreference,
  writeScanProfilePreference,
} from '@/composition/scanner';

const SERVER_SNAPSHOT = false;

/**
 * Preferensi "sertakan data profil medis" untuk scan. Default nonaktif (minimisasi data).
 * Disimpan per perangkat; bila penyimpanan tidak tersedia, preferensi berlaku untuk sesi ini saja.
 */
export function useScanProfilePreference(): readonly [boolean, (value: boolean) => void] {
  const includeProfile = useSyncExternalStore(
    subscribeScanProfilePreference,
    readScanProfilePreference,
    () => SERVER_SNAPSHOT,
  );

  const setIncludeProfile = useCallback((value: boolean) => {
    writeScanProfilePreference(value);
  }, []);

  return [includeProfile, setIncludeProfile] as const;
}
