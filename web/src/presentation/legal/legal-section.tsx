import type { ReactNode } from 'react';

interface LegalSectionProps {
  id: string;
  number: number;
  title: string;
  children: ReactNode;
}

/** Satu bagian dokumen hukum: kartu putih, nomor, judul, dan isi dengan teks yang mudah dibaca. */
export function LegalSection({ id, number, title, children }: LegalSectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 rounded-[28px] border border-sky-100 bg-white p-5 sm:p-7">
      <h2 id={`${id}-title`} className="flex items-start gap-3 text-lg font-bold leading-snug text-navy-900 sm:text-xl">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-xl bg-sky-100 text-sm font-bold text-sky-800">{number}</span>
        <span className="min-w-0">{title}</span>
      </h2>
      <div className="mt-4 space-y-4 text-sm leading-relaxed text-text-body sm:text-[15px]">{children}</div>
    </section>
  );
}

type CalloutTone = 'info' | 'success' | 'danger' | 'neutral';

const TONES: Record<CalloutTone, string> = {
  info: 'border-sky-200 bg-sky-50 text-sky-950',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-950',
  danger: 'border-rose-300 bg-rose-50 text-rose-950',
  neutral: 'border-slate-200 bg-slate-50 text-slate-800',
};

/** Kotak penekanan di dalam bagian (judul pendek + isi). */
export function LegalCallout({ tone = 'info', title, children }: { tone?: CalloutTone; title: string; children: ReactNode }) {
  return (
    <div className={`rounded-2xl border p-4 sm:p-5 ${TONES[tone]}`}>
      <h3 className="text-sm font-bold sm:text-base">{title}</h3>
      <div className="mt-1.5 text-sm leading-relaxed">{children}</div>
    </div>
  );
}
