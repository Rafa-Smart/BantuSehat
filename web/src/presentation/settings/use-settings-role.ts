'use client';

import { useEffect, useState } from 'react';
import { readCachedMemberRole } from '@/composition/community';
import { readDoctorIntent } from '@/composition/doctor-intent';
import { resolveEffectiveRole } from '@/domain/community/doctor-intent';
import { loadSessionGate } from '@/composition/shell';

/** Apakah pengguna pasien. Peran dibaca dari cache dulu, lalu disegarkan dari server. */
export function useIsPatientRole(): boolean {
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setRole(resolveEffectiveRole(readCachedMemberRole(), readDoctorIntent()));
    });
    loadSessionGate()
      .then((gate) => {
        if (!cancelled) setRole(resolveEffectiveRole(gate.role, readDoctorIntent()) ?? gate.role);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // Peran belum diketahui diperlakukan sebagai pasien (tampilan lengkap).
  return role === null || role === 'patient';
}
