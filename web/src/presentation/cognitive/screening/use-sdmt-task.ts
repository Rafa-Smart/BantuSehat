'use client';

import { useRef, useState } from 'react';
import { buildSdmtAnswerSheet, type SdmtAttempt } from '@/domain/early-detection/cognitive-answer-sheets';
import { SDMT_SYMBOLS_9 } from '@/domain/services/cognitive-screening';
import { scoreSdmt, sdmtSegmentIndex } from '@/domain/services/cognitive-task-scoring';
import { nowMs, randomInt } from '../cognitive-screening-helpers';
import { sdmtResultView } from './cognitive-result-views';
import type { CognitiveTaskDeps } from './use-cognitive-session';

/** 7. SDMT (9 symbols, 90s). */
export function useSdmtTask({ stopAllTasks, setResultView, saveCognitiveResult }: CognitiveTaskDeps) {
  const [sdmtActive, setSdmtActive] = useState(false);
  const [sdmtPractice, setSdmtPractice] = useState(false);
  const [sdmtPracticeDone, setSdmtPracticeDone] = useState(0);
  const [sdmtRemaining, setSdmtRemaining] = useState(90);
  const [sdmtCurrentIdx, setSdmtCurrentIdx] = useState(0);
  const [sdmtCorrect, setSdmtCorrect] = useState(0);
  const [sdmtAttempts, setSdmtAttempts] = useState(0);
  const sdmtCorrectRef = useRef(0);
  const sdmtAttemptsRef = useRef(0);
  const sdmtSegmentsRef = useRef<[number, number, number]>([0, 0, 0]);
  const sdmtTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sdmtLogRef = useRef<SdmtAttempt[]>([]);
  const sdmtShownAtRef = useRef(0);

  const finishSdmt = async () => {
    if (sdmtTimerRef.current) clearInterval(sdmtTimerRef.current);
    setSdmtActive(false);
    const correct = sdmtCorrectRef.current;
    const attempts = sdmtAttemptsRef.current;
    const segs = [...sdmtSegmentsRef.current];
    const score = scoreSdmt(correct, attempts);
    const maxSeg = Math.max(10, ...segs);

    await saveCognitiveResult(
      'sdmt',
      {
        correct_count: correct,
        attempts,
        accuracy_pct: score.acc,
        duration_sec: 90,
        segment_30s_counts: segs,
        answer_sheet: buildSdmtAnswerSheet(segs, correct, attempts, sdmtLogRef.current),
      },
      score.rel,
      sdmtResultView(score, correct, attempts, segs, maxSeg),
    );
  };

  const startSdmt = (practice = false) => {
    stopAllTasks();
    setSdmtActive(true);
    setSdmtPractice(practice);
    setSdmtPracticeDone(0);
    setSdmtRemaining(90);
    setSdmtCurrentIdx(randomInt(SDMT_SYMBOLS_9.length));
    setSdmtCorrect(0);
    setSdmtAttempts(0);
    sdmtCorrectRef.current = 0;
    sdmtAttemptsRef.current = 0;
    sdmtSegmentsRef.current = [0, 0, 0];
    sdmtLogRef.current = [];
    sdmtShownAtRef.current = nowMs();
    setResultView(null);

    if (!practice) {
      let rem = 90;
      sdmtTimerRef.current = setInterval(() => {
        rem -= 1;
        setSdmtRemaining(rem);
        if (rem <= 0) {
          void finishSdmt();
        }
      }, 1000);
    }
  };

  const answerSdmt = (digit1To9: number) => {
    if (!sdmtActive) return;
    if (sdmtPractice) {
      const nextP = sdmtPracticeDone + 1;
      setSdmtPracticeDone(nextP);
      if (nextP >= 6) {
        startSdmt(false);
      } else {
        setSdmtCurrentIdx(randomInt(SDMT_SYMBOLS_9.length));
      }
      return;
    }

    const shownAt = sdmtShownAtRef.current;
    sdmtShownAtRef.current = nowMs();
    sdmtLogRef.current.push({ symbol: SDMT_SYMBOLS_9[sdmtCurrentIdx] ?? '', expected: sdmtCurrentIdx + 1, pressed: digit1To9, sinceLastMs: sdmtShownAtRef.current - shownAt });
    sdmtAttemptsRef.current += 1;
    setSdmtAttempts(sdmtAttemptsRef.current);
    if (digit1To9 === sdmtCurrentIdx + 1) {
      sdmtCorrectRef.current += 1;
      setSdmtCorrect(sdmtCorrectRef.current);
      const seg = sdmtSegmentIndex(sdmtRemaining);
      sdmtSegmentsRef.current[seg] = (sdmtSegmentsRef.current[seg] ?? 0) + 1;
    }
    setSdmtCurrentIdx(randomInt(SDMT_SYMBOLS_9.length));
  };

  return {
    sdmtActive,
    setSdmtActive,
    sdmtPractice,
    sdmtPracticeDone,
    sdmtRemaining,
    sdmtCurrentIdx,
    sdmtCorrect,
    sdmtAttempts,
    sdmtTimerRef,
    startSdmt,
    answerSdmt,
  };
}

export type SdmtTask = ReturnType<typeof useSdmtTask>;
