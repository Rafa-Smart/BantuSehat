'use client';

import { useEffect, useRef, useState } from 'react';
import { consumeChatResultContext, type ChatResultContext } from '@/composition/chat';

/**
 * Konteks hasil (wawancara/deteksi dini/pemindaian) yang dibawa tombol konsultasi dari halaman hasil.
 * Berlaku untuk percakapan ini saja: dilepas pasien, konsultasi baru, atau membuka riwayat lain.
 */
export function useChatResultContext() {
  const consumed = useRef(false);
  const [context, setContext] = useState<ChatResultContext | null>(null);
  // Kirim otomatis (handoff skrining) menunggu ini agar pesan pertama sudah membawa konteks.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (consumed.current) return;
    consumed.current = true;
    const handoff = consumeChatResultContext();
    const timer = window.setTimeout(() => {
      if (handoff) setContext(handoff);
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return { context, ready, release: () => setContext(null) };
}
