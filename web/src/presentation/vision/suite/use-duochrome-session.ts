'use client';

import { useRef, useState } from 'react';
import { duochromeSvg } from '@/domain/early-detection/stimulus-svg';
import { svgToJpegDataUrl } from '@/presentation/early-detection/svg-thumbnail';
import { buildDuochromeAnswerSheet } from '@/domain/early-detection/duochrome-answer-sheet';
import { createUuidV4 } from '@/composition/measurements';
import { summarizeDuochromeTrials, type DuochromePref } from '@/domain/services/vision-suite';
import { useGuidedPhase } from '@/presentation/early-detection/guided/use-guided-phase';
import type { PersistMeasurement } from './use-vision-save';

/** Jumlah soal per mata; posisi merah/hijau ditukar otomatis setiap soal. */
export const DUOCHROME_TRIALS = 3;

function eyeResult(trials: readonly DuochromePref[]) {
  const sum = summarizeDuochromeTrials(trials.length === 0 ? ['equal'] : trials);
  const pref: DuochromePref = trials.length === 1 ? (trials[0] ?? 'equal') : sum.preference;
  return { sum, pref };
}

/** Tes duokrom: sistem memandu mata kanan lalu kiri, 3 soal per mata, dan menyimpan setelah mata kiri selesai. */
export function useDuochromeSession(persistMeasurement: PersistMeasurement) {
  const guided = useGuidedPhase();
  const [duoRightTrials, setDuoRightTrials] = useState<DuochromePref[]>([]);
  const [duoLeftTrials, setDuoLeftTrials] = useState<DuochromePref[]>([]);
  const [duoSwapped, setDuoSwapped] = useState(false);
  const duoIdRef = useRef<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string>();

  const right = eyeResult(duoRightTrials);
  const left = eyeResult(duoLeftTrials);

  const persistDuochrome = async (id: string, rightTrials: DuochromePref[], leftTrials: DuochromePref[]) => {
    const r = eyeResult(rightTrials);
    const l = eyeResult(leftTrials);
    const image = await svgToJpegDataUrl(duochromeSvg(), 160);
    void persistMeasurement(
      'duochrome_balance',
      'duochrome_response',
      {
        right_preference: r.pref,
        left_preference: l.pref,
        right_consistent: r.sum.consistent,
        left_consistent: l.sum.consistent,
        trials_per_eye: Math.max(rightTrials.length, leftTrials.length),
        answer_sheet: buildDuochromeAnswerSheet(rightTrials, leftTrials, image),
      },
      'Merah–Hijau (Duokrom)',
      { reliability_grade: r.sum.consistent && l.sum.consistent ? 'high' : 'medium' },
      'indicative',
      id,
    );
  };

  const finish = (rightTrials: DuochromePref[], leftTrials: DuochromePref[]) => {
    const id = (duoIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    guided.advance();
    void persistDuochrome(id, rightTrials, leftTrials);
  };

  /** Catat jawaban untuk mata yang sedang dites; lanjut ke mata berikutnya atau hasil setelah soal terakhir. */
  const recordDuochromeChoice = (val: DuochromePref) => {
    const rightEye = guided.eyeIndex === 0;
    const next = [...(rightEye ? duoRightTrials : duoLeftTrials), val];
    (rightEye ? setDuoRightTrials : setDuoLeftTrials)(next);
    setDuoSwapped((s) => !s);
    if (next.length < DUOCHROME_TRIALS) return;
    if (rightEye) guided.advance();
    else finish(duoRightTrials, next);
  };

  const retrySaveDuochrome = () => {
    const id = (duoIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    void persistDuochrome(id, duoRightTrials, duoLeftTrials);
  };

  const retakeDuochrome = () => {
    duoIdRef.current = null;
    setMeasurementId(undefined);
    setDuoRightTrials([]);
    setDuoLeftTrials([]);
    setDuoSwapped(false);
    guided.reset();
  };

  return {
    guided,
    duoRightTrials,
    duoLeftTrials,
    duoSwapped,
    duoDone: guided.phase === 'done',
    rightDuoSum: right.sum,
    leftDuoSum: left.sum,
    rPref: right.pref,
    lPref: left.pref,
    measurementId,
    recordDuochromeChoice,
    retrySaveDuochrome,
    retakeDuochrome,
  };
}

export type DuochromeSession = ReturnType<typeof useDuochromeSession>;
