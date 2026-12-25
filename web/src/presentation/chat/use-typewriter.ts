'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { shouldAnimateChat } from './chat-motion';

const TICK_MS = 40;
/** Teks panjang dipercepat agar seluruh jawaban selesai tampil dalam batas ini. */
const MAX_DURATION_MS = 6000;

/**
 * Menampilkan teks sedikit demi sedikit (per kata), seperti aplikasi chat modern.
 * Bila `enabled` false, atau pengguna meminta gerak dikurangi, teks langsung penuh.
 */
export function useTypewriter(fullText: string, enabled: boolean, onProgress?: () => void) {
  const animate = enabled && shouldAnimateChat();
  const tokens = useMemo(() => fullText.split(/(\s+)/), [fullText]);
  const [count, setCount] = useState(0);
  const onProgressRef = useRef(onProgress);
  useEffect(() => {
    onProgressRef.current = onProgress;
  });

  useEffect(() => {
    if (!animate) return;
    const total = tokens.length;
    const perTick = Math.max(2, Math.ceil(total / (MAX_DURATION_MS / TICK_MS)));
    let shown = 0;
    const timer = setInterval(() => {
      shown = Math.min(total, shown + perTick);
      setCount(shown);
      onProgressRef.current?.();
      if (shown >= total) clearInterval(timer);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [animate, tokens]);

  if (!animate) return { text: fullText, done: true };
  return { text: tokens.slice(0, count).join(''), done: count >= tokens.length };
}
