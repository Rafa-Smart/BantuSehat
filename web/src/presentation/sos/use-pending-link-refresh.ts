'use client';

import { useEffect } from 'react';

const POLL_MS = 4000;

/** Selama ada kontak yang belum terhubung, cek status tiap beberapa detik (hanya saat tab terlihat). */
export function usePendingLinkRefresh(active: boolean, refresh: () => Promise<void>) {
  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [active, refresh]);
}
