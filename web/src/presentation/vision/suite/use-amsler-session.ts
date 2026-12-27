'use client';

import { useEffect, useRef, useState } from 'react';
import { amslerSvgMarkup } from '@/domain/early-detection/trace-svg';
import { svgToJpegDataUrl } from '@/presentation/early-detection/svg-thumbnail';
import { buildAmslerAnswerSheet } from '@/domain/early-detection/amsler-answer-sheet';
import { createUuidV4, listMeasurementRecords } from '@/composition/measurements';
import { summarizeAmslerGrid, type AmslerMarkType } from '@/domain/services/vision-suite';
import { useGuidedPhase } from '@/presentation/early-detection/guided/use-guided-phase';
import type { PersistMeasurement } from './use-vision-save';

export function useAmslerSession(persistMeasurement: PersistMeasurement) {
  const guided = useGuidedPhase();
  const amslerEye = guided.eyeIndex;
  const [amslerUsesLens, setAmslerUsesLens] = useState(false);
  const [amslerInverted, setAmslerInverted] = useState(false);
  const [amslerShowGhost, setAmslerShowGhost] = useState(true);
  const [amslerBrush, setAmslerBrush] = useState<AmslerMarkType>('wavy');
  const [amslerRightMarks, setAmslerRightMarks] = useState<Record<string, AmslerMarkType>>({});
  const [amslerLeftMarks, setAmslerLeftMarks] = useState<Record<string, AmslerMarkType>>({});
  const [amslerGhostRight, setAmslerGhostRight] = useState<string[]>([]);
  const [amslerGhostLeft, setAmslerGhostLeft] = useState<string[]>([]);
  const amslerIdRef = useRef<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    listMeasurementRecords('amsler_grid', 1)
      .then((rows) => {
        if (cancelled) return;
        const first = rows[0];
        if (!first) return;
        const rCells = first.result.right_distorted_cells;
        const lCells = first.result.left_distorted_cells;
        if (Array.isArray(rCells)) setAmslerGhostRight(rCells.map(String));
        if (Array.isArray(lCells)) setAmslerGhostLeft(lCells.map(String));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleAmslerCell = (key: string) => {
    const setter = amslerEye === 0 ? setAmslerRightMarks : setAmslerLeftMarks;
    setter((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = amslerBrush;
      return next;
    });
  };

  const activeAmsler = amslerEye === 0 ? amslerRightMarks : amslerLeftMarks;
  const activeGhost = amslerEye === 0 ? amslerGhostRight : amslerGhostLeft;
  const rightAmslerSum = summarizeAmslerGrid(amslerRightMarks);
  const leftAmslerSum = summarizeAmslerGrid(amslerLeftMarks);

  const persistAmsler = async (id: string) => {
    const [right, left] = await Promise.all([
      svgToJpegDataUrl(amslerSvgMarkup(amslerRightMarks), 160),
      svgToJpegDataUrl(amslerSvgMarkup(amslerLeftMarks), 160),
    ]);
    void persistMeasurement(
      'amsler_grid',
      'amsler_grid_response',
      {
        right_normal: rightAmslerSum.isNormal,
        left_normal: leftAmslerSum.isNormal,
        right_distorted_cells: Object.keys(amslerRightMarks),
        left_distorted_cells: Object.keys(amslerLeftMarks),
        right_marks_by_type: rightAmslerSum.marksByType,
        left_marks_by_type: leftAmslerSum.marksByType,
        right_affected_pct: rightAmslerSum.affectedPct,
        left_affected_pct: leftAmslerSum.affectedPct,
        uses_corrective_lens: amslerUsesLens,
        answer_sheet: buildAmslerAnswerSheet(amslerRightMarks, amslerLeftMarks, amslerUsesLens, { right, left }),
      },
      'Tes Garis Kisi (Amsler)',
      { viewing_distance_cm: 30, protocol_mode: 'amsler_20x20' },
      'indicative',
      id,
    );
  };

  const saveAmsler = () => {
    const id = (amslerIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    guided.advance();
    void persistAmsler(id);
  };

  /** Mata kanan selesai → lanjut ke langkah mata kiri; mata kiri selesai → simpan dan tampilkan hasil. */
  const finishAmslerEye = () => {
    if (amslerEye === 0) guided.advance();
    else saveAmsler();
  };

  const retrySaveAmsler = () => {
    const id = (amslerIdRef.current ??= createUuidV4());
    setMeasurementId(id);
    void persistAmsler(id);
  };

  const retakeAmsler = () => {
    amslerIdRef.current = null;
    setMeasurementId(undefined);
    setAmslerRightMarks({});
    setAmslerLeftMarks({});
    guided.reset();
  };

  const clearActiveEyeMarks = () => {
    if (amslerEye === 0) setAmslerRightMarks({});
    else setAmslerLeftMarks({});
  };

  return {
    guided,
    amslerEye,
    finishAmslerEye,
    amslerUsesLens,
    setAmslerUsesLens,
    amslerInverted,
    setAmslerInverted,
    amslerShowGhost,
    setAmslerShowGhost,
    amslerBrush,
    setAmslerBrush,
    amslerDone: guided.phase === 'done',
    activeAmsler,
    activeGhost,
    rightAmslerSum,
    leftAmslerSum,
    measurementId,
    toggleAmslerCell,
    retrySaveAmsler,
    retakeAmsler,
    clearActiveEyeMarks,
  };
}

export type AmslerSession = ReturnType<typeof useAmslerSession>;
