'use client';

import { useRef, useState } from 'react';
import { buildRecallAnswerSheet } from '@/domain/early-detection/cognitive-answer-sheets';
import { RECALL_WORD_SETS } from '@/domain/services/cognitive-screening';
import { scoreRecall } from '@/domain/services/cognitive-task-scoring';
import { randomInt, shuffleStrings } from '../cognitive-screening-helpers';
import { recallResultView } from './cognitive-result-views';
import type { CognitiveTaskDeps } from './use-cognitive-session';

/** 2. 5-Word Delayed Recall. */
export function useRecallTask({ stopAllTasks, setResultView, saveCognitiveResult }: CognitiveTaskDeps) {
  const [recallSetIdx, setRecallSetIdx] = useState(0);
  const [recallStep, setRecallStep] = useState<0 | 1 | 2 | 3>(0);
  const [recallMathIdx, setRecallMathIdx] = useState(0);
  const [recallMathCorrect, setRecallMathCorrect] = useState(0);
  const [freeRecallInput, setFreeRecallInput] = useState('');
  const [pickedWords, setPickedWords] = useState<string[]>([]);
  const [recognitionPool, setRecognitionPool] = useState<string[]>([]);
  const mathChosenRef = useRef<number[]>([]);

  const startRecall = () => {
    stopAllTasks();
    const idx = randomInt(RECALL_WORD_SETS.length);
    const set = RECALL_WORD_SETS[idx]!;
    setRecallSetIdx(idx);
    setRecallStep(1);
    setRecallMathIdx(0);
    setRecallMathCorrect(0);
    mathChosenRef.current = [];
    setFreeRecallInput('');
    setPickedWords([]);
    setRecognitionPool(shuffleStrings([...set.targets, ...set.distractors]));
    setResultView(null);
  };

  const answerRecallMath = (choice: number) => {
    const set = RECALL_WORD_SETS[recallSetIdx]!;
    const q = set.mathDistractors[recallMathIdx]!;
    mathChosenRef.current.push(choice);
    if (choice === q.answer) setRecallMathCorrect((c) => c + 1);
    if (recallMathIdx + 1 < set.mathDistractors.length) {
      setRecallMathIdx((i) => i + 1);
    } else {
      setRecallStep(3);
    }
  };

  const finishRecall = async () => {
    const set = RECALL_WORD_SETS[recallSetIdx]!;
    const score = scoreRecall(set.targets, freeRecallInput, pickedWords, recallMathCorrect);

    setRecallStep(0);
    await saveCognitiveResult(
      'recall',
      {
        words_recalled: score.best,
        words_total: set.targets.length,
        free_recalled: score.freeHits,
        recognition_recalled: score.recogHits,
        false_alarms: score.falseAlarms,
        math_distractor_correct: recallMathCorrect,
        word_set_index: recallSetIdx,
        answer_sheet: buildRecallAnswerSheet({ targets: set.targets, freeText: freeRecallInput, picked: pickedWords, mathCorrect: recallMathCorrect, mathTotal: set.mathDistractors.length, math: set.mathDistractors.map((q, i) => ({ prompt: q.prompt, choices: q.choices, chosen: mathChosenRef.current[i] ?? Number.NaN })), pool: recognitionPool }),
      },
      score.rel,
      recallResultView(score, recallMathCorrect, recallSetIdx),
    );
  };

  return {
    recallSetIdx,
    recallStep,
    setRecallStep,
    recallMathIdx,
    freeRecallInput,
    setFreeRecallInput,
    pickedWords,
    setPickedWords,
    recognitionPool,
    startRecall,
    answerRecallMath,
    finishRecall,
  };
}

export type RecallTask = ReturnType<typeof useRecallTask>;
