'use client';

import { stroopSvg } from '@/domain/early-detection/stimulus-svg';
import { svgsToJpegDataUrls } from '@/presentation/early-detection/svg-thumbnail';
import { buildStroopAnswerSheet, type StroopLogEntry } from '@/domain/early-detection/cognitive-answer-sheets';
import { useRef, useState } from 'react';
import {
  buildStroopTrials,
  STROOP_COLORS,
  summarizeStroop,
  type StroopTrialSpec,
} from '@/domain/services/cognitive-screening';
import { nowMs, randomSeed } from '../cognitive-screening-helpers';
import { stroopResultView } from './cognitive-result-views';
import type { CognitiveTaskDeps } from './use-cognitive-session';

/** 5. Stroop (3 practice + 24 balanced). */
export function useStroopTask({ stopAllTasks, setResultView, saveCognitiveResult }: CognitiveTaskDeps) {
  const [stroopActive, setStroopActive] = useState(false);
  const [stroopPractice, setStroopPractice] = useState(false);
  const [stroopTrials, setStroopTrials] = useState<StroopTrialSpec[]>([]);
  const [stroopIdx, setStroopIdx] = useState(0);
  const stroopShownAtRef = useRef<number>(0);
  const stroopNeutRef = useRef<number[]>([]);
  const stroopCongRef = useRef<number[]>([]);
  const stroopIncongRef = useRef<number[]>([]);
  const stroopCorrectRef = useRef<number>(0);
  const stroopLogRef = useRef<StroopLogEntry[]>([]);

  const startStroop = (withPractice = true) => {
    stopAllTasks();
    const seedVal = randomSeed();
    const trials = withPractice
      ? buildStroopTrials(seedVal, 1).slice(0, 3)
      : buildStroopTrials(seedVal, 8);
    setStroopActive(true);
    setStroopPractice(withPractice);
    setStroopTrials(trials);
    setStroopIdx(0);
    stroopShownAtRef.current = nowMs();
    stroopNeutRef.current = [];
    stroopCongRef.current = [];
    stroopIncongRef.current = [];
    stroopCorrectRef.current = 0;
    stroopLogRef.current = [];
    setResultView(null);
  };

  const answerStroop = async (chosenInk: number) => {
    const trial = stroopTrials[stroopIdx];
    if (!stroopActive || !trial) return;
    const rt = Math.min(4500, Math.max(120, nowMs() - stroopShownAtRef.current));
    if (!stroopPractice) {
      stroopLogRef.current.push({ condition: trial.condition, word: trial.displayWord, inkLabel: STROOP_COLORS[trial.inkIndex]?.label ?? '', chosenLabel: STROOP_COLORS[chosenInk]?.label ?? '', rtMs: rt });
    }
    if (!stroopPractice && chosenInk === trial.inkIndex) {
      stroopCorrectRef.current += 1;
      if (trial.condition === 'neutral') stroopNeutRef.current.push(rt);
      else if (trial.condition === 'congruent') stroopCongRef.current.push(rt);
      else stroopIncongRef.current.push(rt);
    }

    if (stroopIdx + 1 < stroopTrials.length) {
      setStroopIdx((i) => i + 1);
      stroopShownAtRef.current = nowMs();
      return;
    }
    if (stroopPractice) {
      startStroop(false);
      return;
    }

    setStroopActive(false);
    const summary = summarizeStroop(
      stroopNeutRef.current,
      stroopCongRef.current,
      stroopIncongRef.current,
      stroopCorrectRef.current,
      stroopTrials.length,
    );
    const maxBar = Math.max(
      1000,
      summary.neutralMedianMs,
      summary.congruentMedianMs,
      summary.incongruentMedianMs,
    );

    const stroopImages = await svgsToJpegDataUrls(stroopLogRef.current.map((e) => stroopSvg(e.word, STROOP_COLORS.find((c) => c.label === e.inkLabel)?.css ?? '#000')), 56);
    await saveCognitiveResult(
      'stroop',
      {
        neutral_median_ms: summary.neutralMedianMs,
        congruent_median_ms: summary.congruentMedianMs,
        incongruent_median_ms: summary.incongruentMedianMs,
        interference_ms: summary.interferenceMs,
        accuracy_pct: summary.accuracyPct,
        trials: stroopTrials.length,
        answer_sheet: buildStroopAnswerSheet(stroopLogRef.current, stroopImages),
      },
      summary.reliabilityGrade,
      stroopResultView(summary, maxBar),
    );
  };

  return {
    stroopActive,
    setStroopActive,
    stroopPractice,
    stroopTrials,
    stroopIdx,
    startStroop,
    answerStroop,
  };
}

export type StroopTask = ReturnType<typeof useStroopTask>;
