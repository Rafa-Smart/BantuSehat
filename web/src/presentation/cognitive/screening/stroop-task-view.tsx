'use client';

import { STROOP_COLORS } from '@/domain/services/cognitive-screening';
import { ScreeningPracticeBanner } from '@/presentation/components/screening-flow-shell';
import { StroopStage } from '../stages/stroop-stage';
import { CognitiveTestCard, START_BUTTON } from './cognitive-test-card';
import type { StroopTask } from './use-stroop-task';

export function StroopTaskView({ ageConfirmed, task }: { ageConfirmed: boolean; task: StroopTask }) {
  const { stroopActive, stroopPractice, stroopTrials, stroopIdx } = task;
  const current = stroopTrials[stroopIdx];
  return (
    <CognitiveTestCard
      title="Tes Warna & Kata (Stroop)"
      hint="Pilih WARNA tulisan, bukan arti katanya. Contoh: kata MERAH yang ditulis dengan warna biru, jawabannya BIRU."
    >
      {!stroopActive ? (
        <button type="button" disabled={!ageConfirmed} onClick={() => task.startStroop(true)} className={START_BUTTON}>
          Mulai tes (latihan + 24 kali)
        </button>
      ) : current ? (
        <div className="space-y-4">
          {stroopPractice ? (
            <ScreeningPracticeBanner
              message={`Latihan ${stroopIdx + 1}/${stroopTrials.length} · Abaikan arti kata, pilih warna tulisannya.`}
              onSkip={() => task.startStroop(false)}
            />
          ) : (
            <p className="text-center text-xs font-semibold text-text-muted">
              Percobaan {stroopIdx + 1} dari {stroopTrials.length}
            </p>
          )}
          <StroopStage word={current.displayWord} inkCss={STROOP_COLORS[current.inkIndex]?.css} onPick={(idx) => void task.answerStroop(idx)} />
        </div>
      ) : null}
    </CognitiveTestCard>
  );
}
