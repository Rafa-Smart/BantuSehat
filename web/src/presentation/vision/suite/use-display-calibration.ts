'use client';

import { useEffect, useState } from 'react';
import { REFERENCE_CARD_WIDTH_MM, readDisplayCalibration } from '@/composition/measurements';

export function useDisplayCalibration() {
  const [calibrationWidthPx, setCalibrationWidthPx] = useState(320);
  const [savedPpm, setSavedPpm] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      const cal = readDisplayCalibration();
      if (!cancelled && cal) setSavedPpm(cal.pixelsPerMm);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const pixelsPerMm = savedPpm ?? calibrationWidthPx / REFERENCE_CARD_WIDTH_MM;

  return { calibrationWidthPx, setCalibrationWidthPx, savedPpm, pixelsPerMm };
}
