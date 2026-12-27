import type { ReactNode } from 'react';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';

/** Kartu satu tes deteksi dini: judul, petunjuk singkat, lalu isi tes. */
export function CognitiveTestCard({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <FrostedGlassCard padding="p-6 sm:p-8" className="space-y-5">
      <header className="space-y-1">
        <h2 className="text-lg font-extrabold text-navy-800">{title}</h2>
        {hint ? <p className="text-sm leading-relaxed text-text-muted">{hint}</p> : null}
      </header>
      {children}
    </FrostedGlassCard>
  );
}

export const START_BUTTON = 'rounded-2xl bg-sky-600 px-6 py-3.5 text-sm font-bold text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-50';
export const PRACTICE_BUTTON = 'rounded-2xl border-2 border-slate-300 px-5 py-3 text-sm font-bold text-navy-800 transition hover:bg-slate-50 disabled:opacity-50';
