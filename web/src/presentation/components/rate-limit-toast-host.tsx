'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  RATE_LIMIT_EVENT,
  formatRateLimitMessage,
  type RateLimitDetail,
} from '@/core/network/rate-limit-feedback';

const HIDE_AFTER_READY_MS = 3000;
const UNKNOWN_DELAY_HIDE_MS = 5000;

interface ActiveNotice {
  retryAfterSeconds: number | null;
  remainingSeconds: number;
}

/** Toast batas permintaan: menampilkan hitung mundur, lalu menghilang saat jeda habis. */
export function RateLimitToastHost() {
  const [notice, setNotice] = useState<ActiveNotice | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
    setNotice(null);
  }, []);

  useEffect(() => {
    const onRateLimited = (event: Event) => {
      const detail = (event as CustomEvent<RateLimitDetail>).detail;
      const retryAfterSeconds = detail?.retryAfterSeconds ?? null;
      if (hideTimer.current) clearTimeout(hideTimer.current);
      hideTimer.current = null;
      setNotice({ retryAfterSeconds, remainingSeconds: retryAfterSeconds ?? 0 });
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    window.addEventListener(RATE_LIMIT_EVENT, onRateLimited);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener(RATE_LIMIT_EVENT, onRateLimited);
      window.removeEventListener('keydown', onKeyDown);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [dismiss]);

  // Hitung mundur satu detik per tick, lalu sembunyikan sebentar setelah habis.
  useEffect(() => {
    if (!notice) return;
    if (notice.retryAfterSeconds === null) {
      // Jeda tidak diketahui: tampilkan sebentar lalu sembunyikan.
      hideTimer.current = setTimeout(dismiss, UNKNOWN_DELAY_HIDE_MS);
      return;
    }
    if (notice.remainingSeconds > 0) {
      const tick = setTimeout(
        () => setNotice((current) => (current ? { ...current, remainingSeconds: current.remainingSeconds - 1 } : current)),
        1000,
      );
      return () => clearTimeout(tick);
    }
    hideTimer.current = setTimeout(dismiss, HIDE_AFTER_READY_MS);
    return undefined;
  }, [notice, dismiss]);

  if (!notice) return null;

  const message =
    notice.retryAfterSeconds === null
      ? formatRateLimitMessage(null)
      : notice.remainingSeconds > 0
        ? formatRateLimitMessage(notice.remainingSeconds)
        : 'Anda sudah bisa mencoba lagi.';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-6 z-[1000] mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 shadow-lg"
    >
      <p className="flex-1 leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Tutup pemberitahuan"
        className="shrink-0 rounded-lg px-2 text-amber-900 hover:bg-amber-100"
      >
        ×
      </button>
    </div>
  );
}
