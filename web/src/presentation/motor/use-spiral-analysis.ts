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
import { spiralSvgMarkup } from '@/domain/early-detection/trace-svg';
import { svgToJpegDataUrl } from '@/presentation/early-detection/svg-thumbnail';
import { CANVAS_SIZE } from './motor-constants';

/** Hasil spiral per tangan, asimetri kanan/kiri, serta analisis + simpan goresan yang sedang digambar. */
export function useSpiralAnalysis({
  spiralHand,
  pointsRef,
  advance,
  clearStroke,
  persistMotorMeasurement,
  setSaveError,
}: {
  spiralHand: 'right' | 'left';
  pointsRef: MutableRefObject<SpiralPoint[]>;
  /** Pindah ke langkah berikutnya (tangan kiri, lalu hasil). */
  advance: () => void;
  clearStroke: () => void;
  persistMotorMeasurement: (payload: MotorSavePayload) => Promise<void>;
  setSaveError: (message: string | null) => void;
}) {
  const [spiralRight, setSpiralRight] = useState<SpiralSummary | null>(null);
  const [spiralLeft, setSpiralLeft] = useState<SpiralSummary | null>(null);
  const [spiralRightPoints, setSpiralRightPoints] = useState(0);
  const [spiralLeftPoints, setSpiralLeftPoints] = useState(0);
  const [traces, setTraces] = useState<{ right?: SpiralPoint[]; left?: SpiralPoint[] }>({});

  const analyzeAndSaveSpiral = async () => {
    if (pointsRef.current.length < 10) return;
    const summary = analyzeArchimedesSpiral(
      pointsRef.current,
      CANVAS_SIZE / 2,
      CANVAS_SIZE / 2,
    );
    if (summary.durationMs < 500) {
      setSaveError(
        'Gambar spiral terlalu cepat (< 0,5 detik). Gambarlah lebih perlahan agar getaran bisa dianalisis.',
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

    const drawn = [...pointsRef.current];
    setTraces((prev) => ({ ...prev, [spiralHand]: drawn }));
    advance();
    clearStroke();
    const image = await svgToJpegDataUrl(spiralSvgMarkup(drawn, CANVAS_SIZE), 160);
    await persistMotorMeasurement(
      buildSpiralSavePayload(createUuidV4(), spiralHand, summary, capturedCount, asym, image),
    );
  };

  /** Hapus hasil kedua tangan untuk mengulang tes dari tangan kanan. */
  const resetAnalysis = () => {
    setSpiralRight(null);
    setSpiralLeft(null);
    setSpiralRightPoints(0);
    setSpiralLeftPoints(0);
    setTraces({});
  };

  const activeSpiral = spiralHand === 'right' ? spiralRight : spiralLeft;
  const spiralAsym =
    spiralRight && spiralLeft
      ? computeAsymmetryPct(spiralRight.meanRadialErrorPx, spiralLeft.meanRadialErrorPx)
      : null;

  return {
    resetAnalysis,
    traces,
    spiralRight,
    spiralLeft,
    spiralRightPoints,
    spiralLeftPoints,
    activeSpiral,
    spiralAsym,
    analyzeAndSaveSpiral,
  };
}
