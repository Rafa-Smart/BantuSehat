'use client';

import { useRef, useState } from 'react';
import { buildReactionAnswerSheet } from '@/domain/early-detection/cognitive-answer-sheets';
import { scorePvt } from '@/domain/services/cognitive-task-scoring';
import { nowMs, randomInt } from '../cognitive-screening-helpers';
import { pvtResultView } from './cognitive-result-views';
import type { CognitiveTaskDeps } from './use-cognitive-session';

/** 1. PVT Reaction (2 practice + 10 scored). */
export function usePvtTask({ stopAllTasks, setResultView, saveCognitiveResult }: CognitiveTaskDeps) {
  const [pvtActive, setPvtActive] = useState(false);
  const [pvtPractice, setPvtPractice] = useState(false);
  const [pvtPracticeDone, setPvtPracticeDone] = useState(0);
  const [pvtReady, setPvtReady] = useState(false);
  const [pvtTooEarly, setPvtTooEarly] = useState(false);
  const [pvtSamples, setPvtSamples] = useState<number[]>([]);
  const [pvtFalseStarts, setPvtFalseStarts] = useState(0);
  const pvtStimulusAtRef = useRef<number>(0);
  const pvtTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const schedulePvt = () => {
    if (pvtTimerRef.current) clearTimeout(pvtTimerRef.current);
    const delay = 1500 + randomInt(3000);
    pvtTimerRef.current = setTimeout(() => {
      pvtStimulusAtRef.current = nowMs();
      setPvtReady(true);
      setPvtTooEarly(false);
    }, delay);
  };

  const startPvt = (withPractice = true) => {
    stopAllTasks();
    setPvtActive(true);
    setPvtPractice(withPractice);
    setPvtPracticeDone(0);
    setPvtFalseStarts(0);
    setPvtReady(false);
    setPvtTooEarly(false);
    setPvtSamples([]);
    setResultView(null);
    schedulePvt();
  };

  const skipPvtPractice = () => {
    setPvtPractice(false);
    setPvtReady(false);
    schedulePvt();
  };

  const tapPvt = async () => {
    if (!pvtActive) return;
    if (!pvtReady) {
      setPvtTooEarly(true);
      if (!pvtPractice) setPvtFalseStarts((c) => c + 1);
      schedulePvt();
      return;
    }
    const rt = Math.min(3000, Math.max(100, nowMs() - pvtStimulusAtRef.current));
    if (pvtPractice) {
      const nextP = pvtPracticeDone + 1;
      setPvtPracticeDone(nextP);
      setPvtReady(false);
      if (nextP >= 2) setPvtPractice(false);
      schedulePvt();
      return;
    }
    const nextSamples = [...pvtSamples, rt];
    setPvtSamples(nextSamples);
    if (nextSamples.length < 10) {
      setPvtReady(false);
      schedulePvt();
      return;
    }
    if (pvtTimerRef.current) clearTimeout(pvtTimerRef.current);
    setPvtActive(false);
    setPvtReady(false);
    const score = scorePvt(nextSamples, pvtFalseStarts);
    await saveCognitiveResult(
      'reaction',
      {
        median_ms: score.median,
        iqr_ms: score.iqr,
        lapses: score.lapses,
        false_starts: pvtFalseStarts,
        trials: nextSamples.length,
        samples_ms: nextSamples,
        answer_sheet: buildReactionAnswerSheet(nextSamples, pvtFalseStarts),
      },
      score.rel,
      pvtResultView(score, nextSamples, pvtFalseStarts),
    );
  };

  return {
    pvtActive,
    setPvtActive,
    pvtPractice,
    pvtPracticeDone,
    pvtReady,
    pvtTooEarly,
    pvtSamples,
    pvtTimerRef,
    startPvt,
    skipPvtPractice,
    tapPvt,
  };
}

export type PvtTask = ReturnType<typeof usePvtTask>;
