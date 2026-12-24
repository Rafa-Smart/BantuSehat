'use client';

import { STROOP_COLORS } from '@/domain/services/cognitive-screening';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { ScreeningPracticeBanner } from '@/presentation/components/screening-flow-shell';
import type { StroopTask } from './use-stroop-task';

export function StroopTaskView({ ageConfirmed, task }: { ageConfirmed: boolean; task: StroopTask }) {
  const { stroopActive, stroopPractice, stroopTrials, stroopIdx } = task;
  const currentStroop = stroopTrials[stroopIdx];
  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-base font-bold text-navy-800">
        Tes Warna & Kata · Stroop (Pilih WARNA TULISAN, Bukan Kata)
      </h2>
      {!stroopActive ? (
        <button
          type="button"
          disabled={!ageConfirmed}
          onClick={() => task.startStroop(true)}
          className="rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          Mulai Tes Warna & Kata (Latihan + 24 Kali)
        </button>
      ) : currentStroop ? (
        <div className="space-y-4 text-center">
          {stroopPractice ? (
            <ScreeningPracticeBanner
              message={`Latihan ${stroopIdx + 1}/${stroopTrials.length} · Abaikan arti kata, pilih warna tulisannya.`}
              onSkip={() => task.startStroop(false)}
            />
          ) : (
            <p className="text-xs font-semibold text-text-muted">
              Percobaan {stroopIdx + 1}/{stroopTrials.length}
            </p>
          )}
          <div className="rounded-2xl border border-sky-200 bg-white py-8">
            <span
              className="text-4xl font-black tracking-widest"
              style={{ color: STROOP_COLORS[currentStroop.inkIndex]?.css }}
            >
              {currentStroop.displayWord}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STROOP_COLORS.map((c, idx) => (
              <button
                key={c.label}
                type="button"
                onClick={() => void task.answerStroop(idx)}
                className="rounded-xl border border-slate-200 bg-white py-3 text-sm font-bold text-navy-800 hover:bg-sky-50"
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </FrostedGlassCard>
  );
}
