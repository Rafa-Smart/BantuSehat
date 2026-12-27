'use client';

import { PvtStage } from '../stages/pvt-stage';
import { CognitiveTestCard, START_BUTTON } from './cognitive-test-card';
import { ScreeningPracticeBanner } from '@/presentation/components/screening-flow-shell';
import type { PvtTask } from './use-pvt-task';

export function PvtTaskView({ ageConfirmed, task }: { ageConfirmed: boolean; task: PvtTask }) {
  const { pvtActive, pvtPractice, pvtPracticeDone, pvtReady, pvtTooEarly, pvtSamples } = task;
  return (
    <CognitiveTestCard
      title="Tes Kecepatan Reaksi (PVT · 10 kali)"
      hint="Tekan kotak secepatnya saat berubah hijau. Ada 2 latihan, lalu 10 percobaan dengan jeda acak 1,5–4,5 detik."
    >
      {!pvtActive ? (
        <button type="button" disabled={!ageConfirmed} onClick={() => task.startPvt(true)} className={START_BUTTON}>
          Mulai Tes Reaksi
        </button>
      ) : (
        <div className="space-y-3">
          {pvtPractice ? (
            <ScreeningPracticeBanner
              message={`Latihan ${pvtPracticeDone + 1}/2 · Biasakan dulu sebelum dinilai.`}
              onSkip={task.skipPvtPractice}
            />
          ) : null}
          <PvtStage
            state={pvtReady ? 'go' : pvtTooEarly ? 'early' : 'wait'}
            onTap={() => void task.tapPvt()}
            label={
              pvtReady
                ? 'TEKAN SEKARANG!'
                : pvtTooEarly
                  ? 'Terlalu cepat! Tunggu warna hijau...'
                  : pvtPractice
                    ? `Latihan ${pvtPracticeDone + 1}/2 · Tunggu hijau...`
                    : `Percobaan ${pvtSamples.length + 1}/10 · Tunggu hijau...`
            }
          />
        </div>
      )}
    </CognitiveTestCard>
  );
}
