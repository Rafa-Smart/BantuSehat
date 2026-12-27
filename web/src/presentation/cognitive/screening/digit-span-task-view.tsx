'use client';

import { DigitPadStage, DigitShowStage } from '../stages/digit-stage';
import { CognitiveTestCard, START_BUTTON } from './cognitive-test-card';
import type { DigitSpanTask } from './use-digit-span-task';

export function DigitSpanTaskView({ ageConfirmed, task }: { ageConfirmed: boolean; task: DigitSpanTask }) {
  const { digitActive, digitView, digitShowing, digitRevealPos, digitInput, setDigitInput } = task;
  return (
    <CognitiveTestCard
      title="Tes Ingat Angka (maju & mundur)"
      hint="Angka tampil satu per detik. Ketik urutannya sama seperti tadi (maju), atau dibalik (mundur) bila diminta."
    >
      {!digitActive ? (
        <button type="button" disabled={!ageConfirmed} onClick={task.startDigitSpan} className={START_BUTTON}>
          Mulai tes ingat angka
        </button>
      ) : (
        <div className="space-y-4">
          <p className="text-center text-sm font-bold text-navy-800">
            {digitView.backward ? 'Urutan MUNDUR (dibalik)' : 'Urutan MAJU (sama seperti tadi)'} · {digitView.currentLength} angka · percobaan {digitView.trialAtLength + 1}/2
          </p>
          {digitShowing ? (
            <DigitShowStage digit={digitView.currentSequence[digitRevealPos] ?? ''} />
          ) : (
            <DigitPadStage
              value={digitInput}
              onDigit={(d) => setDigitInput((prev) => prev + d)}
              onBackspace={() => setDigitInput((prev) => prev.slice(0, -1))}
              onSubmit={() => void task.submitDigitSpan()}
            />
          )}
        </div>
      )}
    </CognitiveTestCard>
  );
}
