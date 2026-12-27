'use client';

import { SDMT_SYMBOLS_9 } from '@/domain/services/cognitive-screening';
import { ScreeningPracticeBanner } from '@/presentation/components/screening-flow-shell';
import { SdmtStage } from '../stages/sdmt-stage';
import { CognitiveTestCard, PRACTICE_BUTTON, START_BUTTON } from './cognitive-test-card';
import type { SdmtTask } from './use-sdmt-task';

export function SdmtTaskView({ ageConfirmed, task }: { ageConfirmed: boolean; task: SdmtTask }) {
  const { sdmtActive, sdmtPractice, sdmtPracticeDone, sdmtRemaining, sdmtCurrentIdx, sdmtCorrect, sdmtAttempts } = task;
  return (
    <CognitiveTestCard
      title="Tes Cocokkan Simbol (SDMT · 90 detik)"
      hint="Lihat kunci simbol dan angkanya, lalu tekan angka yang cocok dengan simbol yang tampil secepat dan setepat mungkin."
    >
      {!sdmtActive ? (
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!ageConfirmed} onClick={() => task.startSdmt(true)} className={PRACTICE_BUTTON}>
            Latihan (6 item)
          </button>
          <button type="button" disabled={!ageConfirmed} onClick={() => task.startSdmt(false)} className={START_BUTTON}>
            Mulai tes simbol (90 detik)
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {sdmtPractice ? (
            <ScreeningPracticeBanner message={`Latihan ${sdmtPracticeDone + 1}/6 · Timer 90 detik dimulai setelah latihan.`} onSkip={() => task.startSdmt(false)} />
          ) : (
            <div className="flex justify-between text-sm font-bold">
              <span className="text-rose-600">Sisa: {sdmtRemaining} dtk</span>
              <span className="text-navy-800">Benar: {sdmtCorrect}/{sdmtAttempts}</span>
            </div>
          )}
          <SdmtStage symbol={SDMT_SYMBOLS_9[sdmtCurrentIdx] ?? ''} onPick={task.answerSdmt} />
        </div>
      )}
    </CognitiveTestCard>
  );
}
