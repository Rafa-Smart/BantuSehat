'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import type { DuochromeSession } from './use-duochrome-session';

export function DuochromeActiveView({ session, saving }: { session: DuochromeSession; saving: boolean }) {
  const {
    duoRightTrials,
    duoLeftTrials,
    duoSwapped,
    rightDuoSum,
    leftDuoSum,
    recordDuochromeChoice,
    saveDuochrome,
  } = session;

  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-lg font-bold text-navy-800">Tes Merah–Hijau (Duokrom) · 3 Kali Acak</h2>
      <p className="text-xs text-text-muted">
        Catat sisi mana yang tampak lebih tegas hingga 3 kali per mata (posisi Merah/Hijau ditukar otomatis untuk cek konsistensi).
      </p>
      <div className="grid grid-cols-2 overflow-hidden rounded-2xl">
        {duoSwapped ? (
          <>
            <div className="flex h-52 items-center sm:h-64 justify-center bg-green-700 text-5xl font-extrabold text-black">
              ◎ E
            </div>
            <div className="flex h-52 items-center sm:h-64 justify-center bg-red-600 text-5xl font-extrabold text-black">
              ◎ E
            </div>
          </>
        ) : (
          <>
            <div className="flex h-52 items-center sm:h-64 justify-center bg-red-600 text-5xl font-extrabold text-black">
              ◎ E
            </div>
            <div className="flex h-52 items-center sm:h-64 justify-center bg-green-700 text-5xl font-extrabold text-black">
              ◎ E
            </div>
          </>
        )}
      </div>
      {(
        [
          ['Mata Kanan', duoRightTrials, 0, rightDuoSum],
          ['Mata Kiri', duoLeftTrials, 1, leftDuoSum],
        ] as const
      ).map(([title, list, eye, sum]) => (
        <div key={title} className="space-y-1.5">
          <p className="text-xs font-bold text-navy-800">
            {title} ({list.length}/3 · {sum.consistent ? 'Konsisten' : 'Ulangi min. 2x'})
          </p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['red', 'Merah Lebih Jelas'],
                ['equal', 'Sama Jelas'],
                ['green', 'Hijau Lebih Jelas'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => recordDuochromeChoice(eye, val)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                  list[list.length - 1] === val
                    ? 'bg-navy-800 text-white'
                    : 'border border-sky-200 bg-white text-navy-800'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button
        type="button"
        disabled={saving}
        onClick={saveDuochrome}
        className="w-full rounded-xl bg-navy-800 px-4 py-3 text-sm font-bold text-white hover:bg-navy-700 disabled:opacity-50"
      >
        Simpan &amp; Lihat Hasil
      </button>
    </FrostedGlassCard>
  );
}
