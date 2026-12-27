'use client';

import { useRef, useState } from 'react';
import { createUuidV4 } from '@/composition/measurements';
import { letterSvg } from '@/domain/early-detection/stimulus-svg';
import { svgsToJpegDataUrls } from '@/presentation/early-detection/svg-thumbnail';
import { buildContrastAnswerSheet, type ContrastTrial } from '@/domain/early-detection/contrast-answer-sheet';
import {
  CONTRAST_LOG_CS_LEVELS,
  buildContrastLetterChoices,
  computePelliRobsonLogCs,
  contrastGrayChannel,
} from '@/domain/services/vision-suite';
import { pickRandomSloan, randomSeed } from '../vision-suite-helpers';
import type { PersistMeasurement } from './use-vision-save';

export function useContrastSession(persistMeasurement: PersistMeasurement) {
  const [csEye, setCsEye] = useState<0 | 1>(0);
  const [csTripletIdx, setCsTripletIdx] = useState(0);
  const [csLetterPos, setCsLetterPos] = useState(0);
  const [csTripletCorrect, setCsTripletCorrect] = useState(0);
  const [csRightTriplets, setCsRightTriplets] = useState<number[]>([]);
  const [csLeftTriplets, setCsLeftTriplets] = useState<number[]>([]);
  const [csLetter, setCsLetter] = useState('C');
  const [csChoices, setCsChoices] = useState<string[]>(['C', 'D', 'H', 'K', 'N', 'R']);
  const [csRightLogCs, setCsRightLogCs] = useState(0);
  const [csLeftLogCs, setCsLeftLogCs] = useState(0);
  const [csDone, setCsDone] = useState(false);
  const csIdRef = useRef<string | null>(null);
  const trialsRef = useRef<ContrastTrial[]>([]);
  const [measurementId, setMeasurementId] = useState<string>();

  const nextContrastPrompt = () => {
    const letter = pickRandomSloan();
    setCsLetter(letter);
    setCsChoices(buildContrastLetterChoices(letter, randomSeed()));
  };

  const persistContrast = async (rLog: number, lLog: number) => {
    const id = (csIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    const images = await svgsToJpegDataUrls(trialsRef.current.map((t) => letterSvg(t.letter, contrastGrayChannel(t.logCs))), 56);
    void persistMeasurement(
      'contrast_sensitivity',
      'contrast_plate_response',
      { right_log_cs: rLog, left_log_cs: lLog, answer_sheet: buildContrastAnswerSheet(trialsRef.current, images) },
      'Tes Kontras Huruf',
      { gamma_corrected: true, protocol_mode: 'pelli_robson_6afc' },
      'indicative',
      id,
    );
  };

  const finishContrastEye = (eye: 0 | 1, rightList: number[], leftList: number[]) => {
    if (eye === 0) {
      setCsRightLogCs(computePelliRobsonLogCs(rightList));
      setCsEye(1);
      setCsTripletIdx(0);
      setCsLetterPos(0);
      setCsTripletCorrect(0);
      nextContrastPrompt();
    } else {
      const rLog = computePelliRobsonLogCs(rightList);
      const lLog = computePelliRobsonLogCs(leftList);
      setCsRightLogCs(rLog);
      setCsLeftLogCs(lLog);
      setCsDone(true);
      void persistContrast(rLog, lLog);
    }
  };

  const handleContrastChoice = (chosen: string | null) => {
    trialsRef.current.push({
      eye: csEye === 0 ? 'right' : 'left',
      logCs: CONTRAST_LOG_CS_LEVELS[csTripletIdx] ?? 0,
      letter: csLetter,
      chosen,
    });
    if (chosen === null) {
      const nextRight = csEye === 0 ? [...csRightTriplets, csTripletCorrect] : csRightTriplets;
      const nextLeft = csEye === 1 ? [...csLeftTriplets, csTripletCorrect] : csLeftTriplets;
      setCsRightTriplets(nextRight);
      setCsLeftTriplets(nextLeft);
      finishContrastEye(csEye, nextRight, nextLeft);
      return;
    }
    const nextCorrect = csTripletCorrect + (chosen === csLetter ? 1 : 0);
    if (csLetterPos < 2) {
      setCsTripletCorrect(nextCorrect);
      setCsLetterPos(csLetterPos + 1);
      nextContrastPrompt();
      return;
    }
    const nextRight = csEye === 0 ? [...csRightTriplets, nextCorrect] : csRightTriplets;
    const nextLeft = csEye === 1 ? [...csLeftTriplets, nextCorrect] : csLeftTriplets;
    setCsRightTriplets(nextRight);
    setCsLeftTriplets(nextLeft);
    setCsLetterPos(0);
    setCsTripletCorrect(0);
    if (nextCorrect >= 2 && csTripletIdx + 1 < CONTRAST_LOG_CS_LEVELS.length) {
      setCsTripletIdx(csTripletIdx + 1);
      nextContrastPrompt();
    } else {
      finishContrastEye(csEye, nextRight, nextLeft);
    }
  };

  const resetContrast = () => {
    csIdRef.current = null;
    trialsRef.current = [];
    setMeasurementId(undefined);
    setCsEye(0);
    setCsTripletIdx(0);
    setCsLetterPos(0);
    setCsTripletCorrect(0);
    setCsRightTriplets([]);
    setCsLeftTriplets([]);
    setCsRightLogCs(0);
    setCsLeftLogCs(0);
    setCsDone(false);
    nextContrastPrompt();
  };

  const retrySaveContrast = () => void persistContrast(csRightLogCs, csLeftLogCs);

  return {
    csEye,
    csTripletIdx,
    csLetterPos,
    csLetter,
    csChoices,
    csRightLogCs,
    csLeftLogCs,
    csDone,
    measurementId,
    handleContrastChoice,
    resetContrast,
    retrySaveContrast,
  };
}

export type ContrastSession = ReturnType<typeof useContrastSession>;
