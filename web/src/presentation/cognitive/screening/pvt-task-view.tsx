'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { ScreeningPracticeBanner } from '@/presentation/components/screening-flow-shell';
import type { PvtTask } from './use-pvt-task';

export function PvtTaskView({ ageConfirmed, task }: { ageConfirmed: boolean; task: PvtTask }) {
  const { pvtActive, pvtPractice, pvtPracticeDone, pvtReady, pvtTooEarly, pvtSamples } = task;
  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-base font-bold text-navy-800">
        Psychomotor Vigilance Task (PVT · 10 Trial)
      </h2>
      <p className="text-xs text-text-muted">
        Klik area target segera saat berubah HIJAU. Diawali 2 latihan, lalu 10 percobaan dengan jeda acak 1,5–4,5 dtk.
      </p>
      {!pvtActive ? (
        <button
          type="button"
          disabled={!ageConfirmed}
          onClick={() => task.startPvt(true)}
          className="rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white hover:bg-sky-700 disabled:opacity-50"
        >
          Mulai Tugas Reaksi
        </button>
      ) : (
        <div className="space-y-3">
          {pvtPractice ? (
            <ScreeningPracticeBanner
              message={`Latihan ${pvtPracticeDone + 1}/2 · Biasakan ritme sebelum penilaian.`}
              onSkip={task.skipPvtPractice}
            />
          ) : null}
          <button
            type="button"
            onClick={() => void task.tapPvt()}
            className={`flex h-40 w-full items-center justify-center rounded-2xl text-lg font-extrabold text-white transition ${
              pvtReady ? 'bg-emerald-600' : 'bg-navy-800'
            }`}
          >
            {pvtReady
              ? 'KLIK SEKARANG!'
              : pvtTooEarly
                ? 'Terlalu cepat! Tunggu warna hijau...'
                : pvtPractice
                  ? `Latihan ${pvtPracticeDone + 1}/2 · Tunggu hijau...`
                  : `Percobaan ${pvtSamples.length + 1}/10 · Tunggu hijau...`}
          </button>
        </div>
      )}
    </FrostedGlassCard>
  );
}
