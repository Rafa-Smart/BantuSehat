'use client';

import { useEffect, useRef, useState } from 'react';

interface RevealTextProps {
  text: string;
  /** Indeks huruf awal, agar beberapa potongan teks muncul beruntun tanpa jeda. */
  startIndex?: number;
}

const STEP_MS = 14;

/**
 * Teks muncul per huruf dari bawah ke atas saat masuk layar (scroll).
 * Teks asli tetap tersedia untuk pembaca layar; animasi dimatikan bila pengguna meminta kurangi gerakan.
 */
export function RevealText({ text, startIndex = 0 }: RevealTextProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      const id = setTimeout(() => setShown(true), 0);
      return () => clearTimeout(id);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  let index = startIndex;
  const words = text.split(/(\s+)/);
  return (
    <span ref={ref} className="reveal-txt" data-shown={shown}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, w) =>
          /^\s+$/.test(word) ? (
            word
          ) : (
            <span key={w} className="reveal-w">
              {Array.from(word).map((char, c) => (
                <span key={c} className="reveal-c" style={{ transitionDelay: `${index++ * STEP_MS}ms` }}>
                  {char}
                </span>
              ))}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
