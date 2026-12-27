'use client';

import { RECALL_WORD_SETS } from '@/domain/services/cognitive-screening';
import { RecallAnswerStage, RecallMathStage, RecallWordsStage } from '../stages/recall-stages';
import { CognitiveTestCard, START_BUTTON } from './cognitive-test-card';
import type { RecallTask } from './use-recall-task';

const NEXT_BUTTON = 'rounded-2xl bg-navy-800 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-navy-900';

const STEP_HINT = [
  'Hafalkan 5 kata, kerjakan beberapa soal hitung, lalu ingat kembali kata tadi.',
  'Langkah 1 dari 3 · Hafalkan 5 kata berikut. Setelah lanjut, kata tidak akan tampil lagi.',
  'Langkah 2 dari 3 · Kerjakan soal hitung berikut.',
  'Langkah 3 dari 3 · Ingat kembali kata tadi.',
] as const;

export function RecallTaskView({ ageConfirmed, task }: { ageConfirmed: boolean; task: RecallTask }) {
  const { recallStep, recallMathIdx, freeRecallInput, setFreeRecallInput, pickedWords, setPickedWords, recognitionPool } = task;
  const set = RECALL_WORD_SETS[task.recallSetIdx]!;
  const question = set.mathDistractors[recallMathIdx];
  return (
    <CognitiveTestCard title="Tes Ingat 5 Kata" hint={STEP_HINT[recallStep]}>
      {recallStep === 0 ? (
        <button type="button" disabled={!ageConfirmed} onClick={task.startRecall} className={START_BUTTON}>
          Mulai tes ingat 5 kata
        </button>
      ) : recallStep === 1 ? (
        <div className="space-y-5">
          <RecallWordsStage words={set.targets} />
          <button type="button" onClick={() => task.setRecallStep(2)} className={NEXT_BUTTON}>
            Sudah hafal, lanjut
          </button>
        </div>
      ) : recallStep === 2 && question ? (
        <RecallMathStage index={recallMathIdx} total={set.mathDistractors.length} prompt={question.prompt} choices={question.choices} onPick={task.answerRecallMath} />
      ) : (
        <div className="space-y-5">
          <RecallAnswerStage
            free={freeRecallInput}
            pool={recognitionPool}
            picked={pickedWords}
            onFreeChange={setFreeRecallInput}
            onToggle={(w) => setPickedWords((prev) => (prev.includes(w) ? prev.filter((x) => x !== w) : [...prev, w]))}
          />
          <button type="button" onClick={() => void task.finishRecall()} className={NEXT_BUTTON}>
            Simpan jawaban
          </button>
        </div>
      )}
    </CognitiveTestCard>
  );
}
