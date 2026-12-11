'use client';

import { useRef, useState, type MutableRefObject } from 'react';
import { createUuidV4 } from '@/composition/measurements';
import {
  analyzeFingerTapping,
  computeAsymmetryPct,
  type TappingSummary,
} from '@/domain/services/motor-assessment';
import { buildTappingSavePayload, type MotorSavePayload } from '@/domain/services/motor-screening-records';

/** Finger Tapping dual-pad: hitung mundur 10 detik, ketukan bergantian, hasil per tangan, dan simpan. */
export function useTappingSession({
  tapTimerRef,
  cancelTapTimer,
  persistMotorMeasurement,
  setSaveError,
}: {
  tapTimerRef: MutableRefObject<ReturnType<typeof setInterval> | null>;
  cancelTapTimer: () => void;
  persistMotorMeasurement: (payload: MotorSavePayload) => Promise<void>;
  setSaveError: (message: string | null) => void;
}) {
  const [tapHand, setTapHand] = useState<'right' | 'left'>('right');
  const [tapRunning, setTapRunning] = useState(false);
  const [tapRemaining, setTapRemaining] = useState(10);
  const [expectedPad, setExpectedPad] = useState<0 | 1>(0);
  const [tapCount, setTapCount] = useState(0);
  const tapTimestampsRef = useRef<number[]>([]);
  const [tapRight, setTapRight] = useState<TappingSummary | null>(null);
  const [tapLeft, setTapLeft] = useState<TappingSummary | null>(null);

  const finishTapping = async () => {
    if (tapTimerRef.current) clearInterval(tapTimerRef.current);
    setTapRunning(false);
    const summary = analyzeFingerTapping(tapTimestampsRef.current, 10);
    const nextRight = tapHand === 'right' ? summary : tapRight;
    const nextLeft = tapHand === 'left' ? summary : tapLeft;
    if (tapHand === 'right') setTapRight(summary);
    else setTapLeft(summary);

    const asym =
      nextRight && nextLeft
        ? computeAsymmetryPct(nextRight.totalTaps, nextLeft.totalTaps)
        : null;

    await persistMotorMeasurement(buildTappingSavePayload(createUuidV4(), tapHand, summary, asym));
  };

  const startTapping = () => {
    if (tapTimerRef.current) clearInterval(tapTimerRef.current);
    tapTimestampsRef.current = [];
    setTapCount(0);
    setTapRemaining(10);
    setExpectedPad(0);
    setTapRunning(true);
    setSaveError(null);
    let rem = 10;
    tapTimerRef.current = setInterval(() => {
      rem -= 1;
      setTapRemaining(rem);
      if (rem <= 0) {
        void finishTapping();
      }
    }, 1000);
  };

  const recordTap = (pad: 0 | 1) => {
    if (!tapRunning || pad !== expectedPad) return;
    tapTimestampsRef.current.push(Date.now());
    setTapCount(tapTimestampsRef.current.length);
    setExpectedPad(pad === 0 ? 1 : 0);
  };

  /** Hentikan hitung mundur tanpa menyimpan (saat berpindah ke tab spiral). */
  const cancelTapping = () => {
    cancelTapTimer();
    setTapRunning(false);
  };

  const activeTap = tapHand === 'right' ? tapRight : tapLeft;
  const tapAsym =
    tapRight && tapLeft ? computeAsymmetryPct(tapRight.totalTaps, tapLeft.totalTaps) : null;

  return {
    tapHand,
    setTapHand,
    tapRunning,
    tapRemaining,
    expectedPad,
    tapCount,
    tapRight,
    tapLeft,
    activeTap,
    tapAsym,
    startTapping,
    recordTap,
    cancelTapping,
  };
}
