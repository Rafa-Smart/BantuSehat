'use client';

import { useRef, useState } from 'react';
import { createUuidV4 } from '@/composition/measurements';
import { jaegerSvg } from '@/domain/early-detection/stimulus-svg';
import { svgsToJpegDataUrls } from '@/presentation/early-detection/svg-thumbnail';
import { buildJaegerAnswerSheet, type JaegerTrial } from '@/domain/early-detection/jaeger-answer-sheet';
import { JAEGER_LEVELS, JAEGER_PASSAGES } from '@/domain/services/vision-suite';
import { useGuidedPhase } from '@/presentation/early-detection/guided/use-guided-phase';
import type { PersistMeasurement } from './use-vision-save';

export function useJaegerSession(persistMeasurement: PersistMeasurement, pixelsPerMm: number) {
  const guided = useGuidedPhase();
  const jaegerEye = guided.eyeIndex;
  const [jaegerStepIdx, setJaegerStepIdx] = useState(0);
  const [jaegerRight, setJaegerRight] = useState<number | null>(null);
  const [jaegerLeft, setJaegerLeft] = useState<number | null>(null);
  const jaegerIdRef = useRef<string | null>(null);
  const trialsRef = useRef<JaegerTrial[]>([]);
  const [measurementId, setMeasurementId] = useState<string>();

  const persistJaeger = async (id: string, right: number | null, left: number | null) => {
    const images = await svgsToJpegDataUrls(trialsRef.current.map((t) => jaegerSvg(JAEGER_PASSAGES[t.level]?.sentence ?? '', t.level)), 112);
    void persistMeasurement(
      'near_vision_jaeger',
      'jaeger_response',
      {
        right_best_j: right ?? 15,
        left_best_j: left ?? 15,
        pixels_per_mm: Number(pixelsPerMm.toFixed(2)),
        answer_sheet: buildJaegerAnswerSheet(trialsRef.current, images),
      },
      'Tes Baca Dekat',
      undefined,
      'indicative',
      id,
    );
  };

  const handleJaegerOption = (option: string | null) => {
    const j = JAEGER_LEVELS[jaegerStepIdx] ?? 14;
    const passage = JAEGER_PASSAGES[j];
    const ok = option !== null && passage !== undefined && option === passage.keyword;
    trialsRef.current.push({ eye: jaegerEye === 0 ? 'right' : 'left', level: j, keyword: passage?.keyword ?? '', chosen: option });
    let nextRight = jaegerRight;
    let nextLeft = jaegerLeft;
    if (ok) {
      if (jaegerEye === 0) {
        nextRight = j;
        setJaegerRight(j);
      } else {
        nextLeft = j;
        setJaegerLeft(j);
      }
      if (jaegerStepIdx + 1 < JAEGER_LEVELS.length) {
        setJaegerStepIdx(jaegerStepIdx + 1);
        return;
      }
    }
    if (jaegerEye === 0) {
      setJaegerStepIdx(0);
      guided.advance();
    } else {
      guided.advance();
      const id = (jaegerIdRef.current ??= createUuidV4());
      setMeasurementId(id);
      void persistJaeger(id, nextRight, nextLeft);
    }
  };

  const retrySaveJaeger = () => {
    const id = (jaegerIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    void persistJaeger(id, jaegerRight, jaegerLeft);
  };

  const retakeJaeger = () => {
    jaegerIdRef.current = null;
    trialsRef.current = [];
    setMeasurementId(undefined);
    setJaegerStepIdx(0);
    setJaegerRight(null);
    setJaegerLeft(null);
    guided.reset();
  };

  return {
    guided,
    jaegerEye,
    jaegerStepIdx,
    jaegerRight,
    jaegerLeft,
    jaegerDone: guided.phase === 'done',
    measurementId,
    handleJaegerOption,
    retrySaveJaeger,
    retakeJaeger,
  };
}

export type JaegerSession = ReturnType<typeof useJaegerSession>;
