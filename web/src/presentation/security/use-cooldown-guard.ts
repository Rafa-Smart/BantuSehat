'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AUTH_COOLDOWN, emptyCooldown, registerAttempt, remainingLockMs,
  type CooldownPolicy, type CooldownState,
} from '@/domain/security/escalating-cooldown';
import { loadCooldown as load, saveCooldown as save } from '@/composition/security';

/**
 * Penjaga klik bertingkat. `guard()` dipanggil di awal aksi: false = ditolak dan `waitMs` terisi
 * (dialog hitung mundur). Bila `persist`, state disimpan di perangkat agar muat ulang halaman tidak membuka kunci.
 */
export function useCooldownGuard(name: string, policy: CooldownPolicy = AUTH_COOLDOWN, persist = true) {
  const stateRef = useRef<CooldownState | null>(null);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const stored = persist ? load(name) : emptyCooldown();
    stateRef.current = stored;
    const frame = window.requestAnimationFrame(() => {
      const t = Date.now();
      setNow(t);
      setUntil(stored.lockedUntil > t ? stored.lockedUntil : 0);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [name, persist]);

  useEffect(() => {
    if (until <= Date.now()) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= until) setUntil(0);
    }, 250);
    return () => window.clearInterval(timer);
  }, [until]);

  const guard = useCallback((): boolean => {
    const t = Date.now();
    const result = registerAttempt(stateRef.current ?? (persist ? load(name) : emptyCooldown()), t, policy);
    stateRef.current = result.state;
    if (persist) save(name, result.state);
    setNow(t);
    setUntil(result.allowed ? 0 : result.state.lockedUntil);
    return result.allowed;
  }, [name, policy, persist]);

  /** Aksi berhasil (mis. login benar): hapus hitungan percobaan. */
  const reset = useCallback(() => {
    stateRef.current = emptyCooldown();
    if (persist) save(name, stateRef.current);
    setUntil(0);
  }, [name, persist]);

  const waitMs = until > now ? until - now : 0;
  return { guard, reset, waitMs, locked: waitMs > 0, dismiss: () => setUntil(0), remainingOf: (s: CooldownState) => remainingLockMs(s, now) };
}
