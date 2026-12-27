'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { DUOCHROME_TRIALS, type DuochromeSession } from './use-duochrome-session';

const HALF = 'flex h-52 items-center justify-center text-5xl font-extrabold text-black sm:h-64';

const CHOICES = [
  ['red', 'Merah lebih jelas'],
  ['equal', 'Sama jelas'],
  ['green', 'Hijau lebih jelas'],
] as const;

/** Satu soal duokrom untuk mata yang sedang dites; posisi warna ditukar otomatis setelah tiap jawaban. */
export function DuochromeActiveView({ session }: { session: DuochromeSession }) {
  const { guided, duoRightTrials, duoLeftTrials, duoSwapped, recordDuochromeChoice } = session;
  const done = guided.eyeIndex === 0 ? duoRightTrials.length : duoLeftTrials.length;
  const eyeName = guided.eyeIndex === 0 ? 'kanan' : 'kiri';
  const red = <div className={`${HALF} bg-red-600`}>◎ E</div>;
  const green = <div className={`${HALF} bg-green-700`}>◎ E</div>;

  return (
    <FrostedGlassCard padding="p-6 sm:p-8" className="space-y-5">
      <header className="space-y-1">
        <p className="text-xs font-bold text-sky-700">Mata {eyeName} · soal {done + 1} dari {DUOCHROME_TRIALS}</p>
        <h2 className="text-xl font-extrabold text-navy-900">Huruf di sisi mana yang tampak lebih hitam dan tajam?</h2>
        <p className="text-sm text-text-muted">Tutup mata {guided.eyeIndex === 0 ? 'kiri' : 'kanan'}. Posisi merah dan hijau ditukar otomatis setiap soal.</p>
      </header>
      <div className="grid grid-cols-2 overflow-hidden rounded-3xl">
        {duoSwapped ? <>{green}{red}</> : <>{red}{green}</>}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {CHOICES.map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => recordDuochromeChoice(val)}
            className="rounded-2xl border-2 border-sky-200 bg-white px-4 py-4 text-sm font-bold text-navy-800 transition hover:bg-sky-50"
          >
            {label}
          </button>
        ))}
      </div>
    </FrostedGlassCard>
  );
}
