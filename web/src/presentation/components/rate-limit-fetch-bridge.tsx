'use client';

import { useEffect } from 'react';
import {
  dispatchRateLimited,
  wrapFetchWithRateLimitFeedback,
} from '@/core/network/rate-limit-feedback';

const PATCHED_MARK = '__healtyRateLimitFeedback';

/**
 * Memasang umpan balik batas permintaan pada fetch browser sekali. Dengan begitu panggilan
 * langsung (Supabase Auth dan data client) juga memicu toast, tanpa mengubah tiap pemanggil.
 */
export function RateLimitFetchBridge() {
  useEffect(() => {
    const target = window as Window & { [PATCHED_MARK]?: boolean };
    if (target[PATCHED_MARK]) return;
    target.fetch = wrapFetchWithRateLimitFeedback(window.fetch.bind(window), dispatchRateLimited);
    target[PATCHED_MARK] = true;
  }, []);

  return null;
}
