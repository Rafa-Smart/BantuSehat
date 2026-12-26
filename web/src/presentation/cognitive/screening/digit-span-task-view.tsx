'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import type { DigitSpanTask } from './use-digit-span-task';

export function DigitSpanTaskView({ ageConfirmed, task }: { ageConfirmed: boolean; task: DigitSpanTask }) {
  const { digitActive, digitView, digitShowing, digitRevealPos, digitInput, setDigitInput } = task;
  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-base font-bold text-navy-800">
        Tugas Rentang Digit (Maju &amp; Mundur · 1 Angka/Detik)
      </h2>
      {!digitActive ? (
        <button
          type="button"
          disabled={!ageConfirmed}
          onClick={task.startDigitSpan}
          className="rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          Mulai Tes Ingat Angka
        </button>
      ) : (
        <div className="space-y-4">
          <p className="text-center text-xs font-bold text-navy-800">
            {digitView.backward ? 'URUTAN MUNDUR (dibalik!)' : 'URUTAN MAJU (sama seperti tadi)'} ·
            Panjang {digitView.currentLength} · Percobaan {digitView.trialAtLength + 1}/2
          </p>
          {digitShowing ? (
            <div className="flex h-44 items-center sm:h-56 justify-center rounded-2xl bg-navy-800 text-7xl font-black text-white">
              {digitView.currentSequence[digitRevealPos] ?? ''}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-sky-200 bg-slate-50 py-3 text-center text-2xl font-extrabold tracking-widest text-navy-800">
                {digitInput || '• • •'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDigitInput((prev) => prev + d)}
                    className="rounded-xl border border-slate-200 bg-white py-2.5 text-base font-bold text-navy-800 hover:bg-sky-50"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setDigitInput((prev) => prev.slice(0, -1))}
                  className="rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-navy-800"
                >
                  Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setDigitInput((prev) => `${prev}0`)}
                  className="rounded-xl border border-slate-200 bg-white py-2.5 text-base font-bold text-navy-800 hover:bg-sky-50"
                >
                  0
                </button>
                <button
                  type="button"
                  disabled={!digitInput}
                  onClick={() => void task.submitDigitSpan()}
                  className="rounded-xl bg-navy-800 py-2.5 text-xs font-bold text-white disabled:opacity-40"
                >
                  Kirim
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </FrostedGlassCard>
  );
}
