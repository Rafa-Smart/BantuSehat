'use client';

import { SDMT_SYMBOLS_9 } from '@/domain/services/cognitive-screening';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { ScreeningPracticeBanner } from '@/presentation/components/screening-flow-shell';
import type { SdmtTask } from './use-sdmt-task';

export function SdmtTaskView({ ageConfirmed, task }: { ageConfirmed: boolean; task: SdmtTask }) {
  const { sdmtActive, sdmtPractice, sdmtPracticeDone, sdmtRemaining, sdmtCurrentIdx, sdmtCorrect, sdmtAttempts } = task;
  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-base font-bold text-navy-800">
        Tes Cocokkan Simbol (SDMT · 9 Simbol · 90 Detik)
      </h2>
      <div className="grid grid-cols-9 gap-1.5">
        {SDMT_SYMBOLS_9.map((sym, i) => (
          <div
            key={sym}
            className="flex flex-col items-center rounded-lg border border-sky-200 bg-slate-50 py-1.5"
          >
            <span className="text-base">{sym}</span>
            <span className="text-xs font-extrabold text-navy-800">{i + 1}</span>
          </div>
        ))}
      </div>
      {!sdmtActive ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!ageConfirmed}
            onClick={() => task.startSdmt(true)}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-navy-800 disabled:opacity-50"
          >
            Latihan (6 Item)
          </button>
          <button
            type="button"
            disabled={!ageConfirmed}
            onClick={() => task.startSdmt(false)}
            className="rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"
          >
            Mulai Tes Simbol (90 Detik)
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {sdmtPractice ? (
            <ScreeningPracticeBanner
              message={`Latihan ${sdmtPracticeDone + 1}/6 · Timer 90 detik dimulai setelah latihan.`}
              onSkip={() => task.startSdmt(false)}
            />
          ) : (
            <div className="flex justify-between text-xs font-bold">
              <span className="text-rose-600">Sisa: {sdmtRemaining} dtk</span>
              <span className="text-navy-800">
                Benar: {sdmtCorrect}/{sdmtAttempts}
              </span>
            </div>
          )}
          <div className="rounded-2xl border-2 border-sky-200 bg-white py-5 text-center text-5xl text-navy-800">
            {SDMT_SYMBOLS_9[sdmtCurrentIdx]}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => task.answerSdmt(n)}
                className="rounded-xl border border-sky-200 bg-sky-50 py-2.5 text-base font-bold text-navy-800 hover:bg-sky-100"
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}
    </FrostedGlassCard>
  );
}
