'use client';

import { buildDigitSpanAnswerSheet } from '@/domain/early-detection/cognitive-answer-sheets';
import { useRef, useState } from 'react';
import { DigitSpanEngine } from '@/domain/services/cognitive-screening';
import { randomSeed } from '../cognitive-screening-helpers';
import { digitSpanResultView } from './cognitive-result-views';
import type { CognitiveTaskDeps } from './use-cognitive-session';

export interface DigitSpanView {
  backward: boolean;
  currentLength: number;
  trialAtLength: number;
  currentSequence: string;
}

/** 6. WAIS Digit Span. */
export function useDigitSpanTask({ stopAllTasks, setResultView, saveCognitiveResult }: CognitiveTaskDeps) {
  const [digitActive, setDigitActive] = useState(false);
  const digitEngineRef = useRef<DigitSpanEngine>(new DigitSpanEngine(33));
  const [digitView, setDigitView] = useState<DigitSpanView>({ backward: false, currentLength: 3, trialAtLength: 0, currentSequence: '' });
  const [digitShowing, setDigitShowing] = useState(false);
  const [digitRevealPos, setDigitRevealPos] = useState(-1);
  const [digitInput, setDigitInput] = useState('');
  const digitTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const syncDigitView = (engine: DigitSpanEngine) => {
    setDigitView({
      backward: engine.backward,
      currentLength: engine.currentLength,
      trialAtLength: engine.trialAtLength,
      currentSequence: engine.currentSequence,
    });
  };

  const playDigitSequence = (engine: DigitSpanEngine) => {
    if (digitTimerRef.current) clearInterval(digitTimerRef.current);
    syncDigitView(engine);
    setDigitShowing(true);
    setDigitRevealPos(0);
    setDigitInput('');
    const len = engine.currentSequence.length;
    let pos = 0;
    digitTimerRef.current = setInterval(() => {
      pos += 1;
      if (pos < len) {
        setDigitRevealPos(pos);
      } else {
        if (digitTimerRef.current) clearInterval(digitTimerRef.current);
        setDigitShowing(false);
        setDigitRevealPos(-1);
      }
    }, 950);
  };

  const startDigitSpan = () => {
    stopAllTasks();
    const engine = new DigitSpanEngine(randomSeed());
    digitEngineRef.current = engine;
    setDigitActive(true);
    setResultView(null);
    playDigitSequence(engine);
  };

  const submitDigitSpan = async () => {
    if (digitShowing || !digitInput) return;
    const engine = digitEngineRef.current;
    engine.submit(digitInput);
    setDigitInput('');
    if (engine.finished) {
      setDigitActive(false);
      const fwd = engine.maxForward;
      const bwd = engine.maxBackward;
      const pts = engine.totalPoints;
      await saveCognitiveResult(
        'digit_span',
        { max_forward: fwd, max_backward: bwd, total_points: pts, answer_sheet: buildDigitSpanAnswerSheet(engine.attempts) },
        'high',
        digitSpanResultView(fwd, bwd, pts),
      );
    } else {
      playDigitSequence(engine);
    }
  };

  return {
    digitActive,
    setDigitActive,
    digitView,
    digitShowing,
    digitRevealPos,
    digitInput,
    setDigitInput,
    digitTimerRef,
    startDigitSpan,
    submitDigitSpan,
  };
}

export type DigitSpanTask = ReturnType<typeof useDigitSpanTask>;
