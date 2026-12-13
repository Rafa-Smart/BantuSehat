'use client';

import { useState, type MutableRefObject } from 'react';
import { createUuidV4 } from '@/composition/measurements';
import {
  analyzeArchimedesSpiral,
  computeAsymmetryPct,
  type SpiralPoint,
  type SpiralSummary,
} from '@/domain/services/motor-assessment';
import { buildSpiralSavePayload, type MotorSavePayload } from '@/domain/services/motor-screening-records';
import { CANVAS_SIZE } from './motor-constants';

/** Hasil spiral per tangan, asimetri kanan/kiri, serta analisis + simpan goresan yang sedang digambar. */
export function useSpiralAnalysis({
  spiralHand,
  pointsRef,
  persistMotorMeasurement,
  setSaveError,
}: {
  spiralHand: 'right' | 'left';
  pointsRef: MutableRefObject<SpiralPoint[]>;
  persistMotorMeasurement: (payload: MotorSavePayload) => Promise<void>;
  setSaveError: (message: string | null) => void;
}) {
  const [spiralRight, setSpiralRight] = useState<SpiralSummary | null>(null);
  const [spiralLeft, setSpiralLeft] = useState<SpiralSummary | null>(null);
  const [spiralRightPoints, setSpiralRightPoints] = useState(0);
  const [spiralLeftPoints, setSpiralLeftPoints] = useState(0);

  const analyzeAndSaveSpiral = async () => {
    if (pointsRef.current.length < 10) return;
    const summary = analyzeArchimedesSpiral(
      pointsRef.current,
      CANVAS_SIZE / 2,
      CANVAS_SIZE / 2,
    );
    if (summary.durationMs < 500) {
      setSaveError(
        'Tarikan spiral terlalu cepat (< 0,5 detik). Gambarlah lebih perlahan agar tremor dapat dianalisis.',
      );
      return;
    }
    const capturedCount = pointsRef.current.length;
    const nextRight = spiralHand === 'right' ? summary : spiralRight;
    const nextLeft = spiralHand === 'left' ? summary : spiralLeft;
    if (spiralHand === 'right') {
      setSpiralRight(summary);
      setSpiralRightPoints(capturedCount);
    } else {
      setSpiralLeft(summary);
      setSpiralLeftPoints(capturedCount);
    }

    const asym =
      nextRight && nextLeft
        ? computeAsymmetryPct(nextRight.meanRadialErrorPx, nextLeft.meanRadialErrorPx)
        : null;

    await persistMotorMeasurement(
      buildSpiralSavePayload(createUuidV4(), spiralHand, summary, capturedCount, asym),
    );
  };

  const activeSpiral = spiralHand === 'right' ? spiralRight : spiralLeft;
  const spiralAsym =
    spiralRight && spiralLeft
      ? computeAsymmetryPct(spiralRight.meanRadialErrorPx, spiralLeft.meanRadialErrorPx)
      : null;

  return {
    spiralRight,
    spiralLeft,
    spiralRightPoints,
    spiralLeftPoints,
    activeSpiral,
    spiralAsym,
    analyzeAndSaveSpiral,
  };
}
