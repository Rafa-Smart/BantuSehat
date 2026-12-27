'use client';

import { useEffect, useRef, useState } from 'react';
import type { VisualFieldTrace } from '@/domain/early-detection/visual-field-answer-sheet';
import { buildVisualFieldSheetWithImages } from './visual-field-sheet';
import type { AnswerSheet } from '@/domain/early-detection/answer-sheet';
import { createUuidV4 } from '@/composition/measurements';
import {
  buildVisualFieldSchedule,
  summarizeVisualField,
  type VisualFieldScheduleItem,
  type VisualFieldSummary,
  type VisualFieldTrial,
} from '@/domain/services/vision-suite';
import { nowMs, randomSeed } from '../vision-suite-helpers';
import type { PersistMeasurement } from './use-vision-save';

type Reliability = 'low' | 'medium' | 'high';

/** Keandalan gabungan kedua mata: terburuk dari keduanya. */
export function combineVfReliability(r: VisualFieldSummary, l: VisualFieldSummary): Reliability {
  return r.reliabilityGrade === 'low' || l.reliabilityGrade === 'low'
    ? 'low'
    : r.reliabilityGrade === 'medium' || l.reliabilityGrade === 'medium'
      ? 'medium'
      : 'high';
}

const EMPTY_TRACE: VisualFieldTrace = { trials: [], falsePositives: 0, fixationLosses: 0 };

const snapshotTrace = (trials: readonly VisualFieldTrial[], falsePositives: number, fixationLosses: number): VisualFieldTrace => ({
  trials: [...trials],
  falsePositives,
  fixationLosses,
});

export function persistVisualFieldResult(
  persistMeasurement: PersistMeasurement,
  id: string,
  r: VisualFieldSummary,
  l: VisualFieldSummary,
  rel: Reliability,
  answerSheet: AnswerSheet,
): void {
  void persistMeasurement(
    'visual_field_screening',
    'visual_field_response',
    {
      right_missed: r.missedCount,
      left_missed: l.missedCount,
      right_false_positives: r.falsePositives,
      left_false_positives: l.falsePositives,
      right_fixation_losses: r.fixationLosses,
      left_fixation_losses: l.fixationLosses,
      right_quadrants: r.seenRatioByQuadrant,
      left_quadrants: l.seenRatioByQuadrant,
      answer_sheet: answerSheet,
    },
    'Luas Pandangan',
    { reliability_grade: rel },
    rel === 'low' ? 'fair' : 'indicative',
    id,
  );
}

export function useVisualFieldSession(persistMeasurement: PersistMeasurement) {
  const vfIdRef = useRef<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string>();
  const vfRightSummaryRef = useRef<VisualFieldSummary | null>(null);
  const [vfEye, setVfEye] = useState<0 | 1>(0);
  const [vfRunning, setVfRunning] = useState(false);
  const [vfDone, setVfDone] = useState(false);
  const [vfTrialIdx, setVfTrialIdx] = useState(0);
  const [vfCurrentItem, setVfCurrentItem] = useState<VisualFieldScheduleItem | null>(null);
  const [vfFixFlash, setVfFixFlash] = useState(false);
  const [vfRightSummary, setVfRightSummary] = useState<VisualFieldSummary | null>(null);
  const [vfLeftSummary, setVfLeftSummary] = useState<VisualFieldSummary | null>(null);

  const vfScheduleRef = useRef<VisualFieldScheduleItem[]>([]);
  const vfTrialsRef = useRef<VisualFieldTrial[]>([]);
  const vfShownAtRef = useRef<number>(0);
  const vfRespondedRef = useRef<boolean>(false);
  const vfFpRef = useRef<number>(0);
  const vfFixLossRef = useRef<number>(0);
  const vfTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vfHideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (vfTimeoutRef.current) clearTimeout(vfTimeoutRef.current);
      if (vfHideTimeoutRef.current) clearTimeout(vfHideTimeoutRef.current);
    };
  }, []);

  const vfEyeTraceRef = useRef<[VisualFieldTrace, VisualFieldTrace]>([EMPTY_TRACE, EMPTY_TRACE]);
  const saveWithSheet = (id: string, r: VisualFieldSummary, l: VisualFieldSummary, rel: Reliability) => void buildVisualFieldSheetWithImages(vfEyeTraceRef.current).then((sheet) => persistVisualFieldResult(persistMeasurement, id, r, l, rel, sheet));

  const runVfTrial = (eye: 0 | 1, idx: number) => {
    const schedule = vfScheduleRef.current;
    if (idx >= schedule.length) {
      const summary = summarizeVisualField(vfTrialsRef.current, vfFpRef.current, vfFixLossRef.current);
      setVfRunning(false);
      setVfCurrentItem(null);
      setVfFixFlash(false);
      vfEyeTraceRef.current[eye] = snapshotTrace(vfTrialsRef.current, vfFpRef.current, vfFixLossRef.current);
      if (eye === 0) {
        vfRightSummaryRef.current = summary;
        setVfRightSummary(summary);
        setVfEye(1);
      } else {
        setVfLeftSummary(summary);
        setVfDone(true);
        const r = vfRightSummaryRef.current ?? summary;
        const l = summary;
        const rel = combineVfReliability(r, l);
        const id = (vfIdRef.current ??= createUuidV4());
        setMeasurementId(id);
        saveWithSheet(id, r, l, rel);
      }
      return;
    }
    const item = schedule[idx];
    if (!item) return;

    vfTimeoutRef.current = setTimeout(() => {
      vfRespondedRef.current = false;
      vfShownAtRef.current = nowMs();
      setVfCurrentItem(item);
      setVfFixFlash(item.kind === 'fixation_catch');

      vfHideTimeoutRef.current = setTimeout(() => {
        if (!vfRespondedRef.current) {
          if (item.kind === 'stimulus' && item.quadrant) {
            vfTrialsRef.current.push({ quadrant: item.quadrant, seen: false, rtMs: null });
          } else if (item.kind === 'fixation_catch') {
            vfFixLossRef.current += 1;
          }
        }
        setVfCurrentItem(null);
        setVfFixFlash(false);
        setVfTrialIdx(idx + 1);
        runVfTrial(eye, idx + 1);
      }, 1150);
    }, item.delayMs);
  };

  const startVisualField = (eye: 0 | 1) => {
    if (vfTimeoutRef.current) clearTimeout(vfTimeoutRef.current);
    if (vfHideTimeoutRef.current) clearTimeout(vfHideTimeoutRef.current);
    vfScheduleRef.current = buildVisualFieldSchedule(randomSeed());
    vfTrialsRef.current = [];
    vfFpRef.current = 0;
    vfFixLossRef.current = 0;
    setVfEye(eye);
    setVfDone(false);
    setVfRunning(true);
    setVfTrialIdx(0);
    setVfCurrentItem(null);
    setVfFixFlash(false);
    runVfTrial(eye, 0);
  };

  const tapVisualField = (fixationBtn: boolean) => {
    if (!vfRunning || vfRespondedRef.current) return;
    vfRespondedRef.current = true;
    const item = vfCurrentItem;
    if (!item || item.kind === 'blank_catch') {
      vfFpRef.current += 1;
      return;
    }
    if (item.kind === 'fixation_catch') {
      if (!fixationBtn) vfFixLossRef.current += 1;
      setVfFixFlash(false);
      return;
    }
    if (item.quadrant) {
      const rt = Math.max(50, nowMs() - vfShownAtRef.current);
      vfTrialsRef.current.push({ quadrant: item.quadrant, seen: true, rtMs: rt });
      setVfCurrentItem(null);
    }
  };

  const retrySaveVisualField = (
    r: VisualFieldSummary,
    l: VisualFieldSummary,
    rel: Reliability,
  ) => {
    const id = (vfIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    saveWithSheet(id, r, l, rel);
  };

  const retakeVisualField = () => {
    vfIdRef.current = null;
    setMeasurementId(undefined);
    vfRightSummaryRef.current = null;
    startVisualField(0);
  };

  return {
    vfEye,
    vfRunning,
    vfDone,
    vfTrialIdx,
    vfCurrentItem,
    vfFixFlash,
    vfRightSummary,
    vfLeftSummary,
    measurementId,
    startVisualField,
    tapVisualField,
    retrySaveVisualField,
    retakeVisualField,
  };
}

export type VisualFieldSession = ReturnType<typeof useVisualFieldSession>;
