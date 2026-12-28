'use client';

import { useEffect, useState } from 'react';

/** Waktu sekarang yang diperbarui tiap 15 detik agar tombol pengingat terbuka tepat saat jadwalnya tiba. */
export function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
