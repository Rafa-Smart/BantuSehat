'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const TICK_MS = 50;

/** Jam putar ulang: maju sendiri saat diputar, bisa dijeda dan digeser ke waktu mana pun. */
export function useReplayClock(endMs: number) {
  const [clock, setClock] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const base = useRef({ at: 0, from: 0 });

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setPlaying(false);
  }, []);
  useEffect(() => stop, [stop]);

  const run = useCallback((from: number) => {
    if (timer.current) clearInterval(timer.current);
    base.current = { at: performance.now(), from };
    setPlaying(true);
    timer.current = setInterval(() => {
      const next = base.current.from + (performance.now() - base.current.at);
      if (next >= endMs) { stop(); setClock(endMs); } else setClock(next);
    }, TICK_MS);
  }, [endMs, stop]);

  return {
    clock,
    playing,
    play: () => run(clock >= endMs ? 0 : clock),
    pause: stop,
    restart: () => { setClock(0); run(0); },
    seek: (ms: number) => { setClock(ms); if (playing) run(ms); },
  };
}
