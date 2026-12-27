'use client';

import { useRef, useState } from 'react';
import { duochromeSvg } from '@/domain/early-detection/stimulus-svg';
import { svgToJpegDataUrl } from '@/presentation/early-detection/svg-thumbnail';
import { buildDuochromeAnswerSheet } from '@/domain/early-detection/duochrome-answer-sheet';
import { createUuidV4 } from '@/composition/measurements';
import { summarizeDuochromeTrials, type DuochromePref } from '@/domain/services/vision-suite';
import type { PersistMeasurement } from './use-vision-save';

export function useDuochromeSession(persistMeasurement: PersistMeasurement) {
  const [duoRightTrials, setDuoRightTrials] = useState<DuochromePref[]>([]);
  const [duoLeftTrials, setDuoLeftTrials] = useState<DuochromePref[]>([]);
  const [duoSwapped, setDuoSwapped] = useState(false);
  const [duoDone, setDuoDone] = useState(false);
  const duoIdRef = useRef<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string>();

  const rightDuoSum = summarizeDuochromeTrials(
    duoRightTrials.length === 0 ? ['equal'] : duoRightTrials,
  );
  const leftDuoSum = summarizeDuochromeTrials(
    duoLeftTrials.length === 0 ? ['equal'] : duoLeftTrials,
  );
  const rPref = duoRightTrials.length === 1 ? duoRightTrials[0] ?? 'equal' : rightDuoSum.preference;
  const lPref = duoLeftTrials.length === 1 ? duoLeftTrials[0] ?? 'equal' : leftDuoSum.preference;

  const persistDuochrome = async (id: string) => {
    const image = await svgToJpegDataUrl(duochromeSvg(), 160);
    void persistMeasurement(
      'duochrome_balance',
      'duochrome_response',
      {
        right_preference: rPref,
        left_preference: lPref,
        right_consistent: rightDuoSum.consistent,
        left_consistent: leftDuoSum.consistent,
        trials_per_eye: Math.max(duoRightTrials.length, duoLeftTrials.length),
        answer_sheet: buildDuochromeAnswerSheet(duoRightTrials, duoLeftTrials, image),
      },
      'Merah–Hijau (Duokrom)',
      {
        reliability_grade: rightDuoSum.consistent && leftDuoSum.consistent ? 'high' : 'medium',
      },
      'indicative',
      id,
    );
  };

  const recordDuochromeChoice = (eye: 0 | 1, val: DuochromePref) => {
    const setter = eye === 0 ? setDuoRightTrials : setDuoLeftTrials;
    setter((prev) => (prev.length >= 3 ? [val] : [...prev, val]));
    setDuoSwapped((s) => !s);
  };

  const saveDuochrome = () => {
    const id = (duoIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    setDuoDone(true);
    void persistDuochrome(id);
  };

  const retrySaveDuochrome = () => {
    const id = (duoIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    void persistDuochrome(id);
  };

  const retakeDuochrome = () => {
    duoIdRef.current = null;
    setMeasurementId(undefined);
    setDuoRightTrials([]);
    setDuoLeftTrials([]);
    setDuoDone(false);
  };

  return {
    duoRightTrials,
    duoLeftTrials,
    duoSwapped,
    duoDone,
    rightDuoSum,
    leftDuoSum,
    rPref,
    lPref,
    measurementId,
    recordDuochromeChoice,
    saveDuochrome,
    retrySaveDuochrome,
    retakeDuochrome,
  };
}

export type DuochromeSession = ReturnType<typeof useDuochromeSession>;
