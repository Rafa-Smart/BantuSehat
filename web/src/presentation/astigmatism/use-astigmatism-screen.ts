'use client';

import { dialSvg } from '@/domain/early-detection/stimulus-svg';
import { svgToJpegDataUrl } from '@/presentation/early-detection/svg-thumbnail';
import { buildAstigmatismAnswerSheet } from '@/domain/early-detection/astigmatism-answer-sheet';
import { useEffect, useState, useCallback } from 'react';
import { createUuidV4, deleteMeasurementRecord, listMeasurementRecords, saveMeasurementRecord, type MeasurementRecordDto } from '@/composition/measurements';
import type { ScreeningStage } from '@/presentation/components/screening-flow-shell';
import { useGuidedPhase } from '@/presentation/early-detection/guided/use-guided-phase';

/** State dan handler layar tes garis radial astigmatisme. */
export function useAstigmatismScreen() {
  const [usesLens, setUsesLens] = useState(false);
  const guided = useGuidedPhase();
  const started = guided.phase !== 'intro';
  const eye: 0 | 1 | 2 = guided.phase === 'done' ? 2 : guided.eyeIndex;
  const [rightUniform, setRightUniform] = useState(true);
  const [leftUniform, setLeftUniform] = useState(true);
  const [rightAxes, setRightAxes] = useState<number[]>([]);
  const [leftAxes, setLeftAxes] = useState<number[]>([]);
  const [rightOrtho, setRightOrtho] = useState(true);
  const [leftOrtho, setLeftOrtho] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const [history, setHistory] = useState<MeasurementRecordDto[]>([]);

  const loadHistory = useCallback(async () => {
    try { setHistory(await listMeasurementRecords('astigmatism', 15)); } catch {}
  }, []);

  useEffect(() => {
    let cancelled = false;
    listMeasurementRecords('astigmatism', 15).then((rows) => { if (!cancelled) setHistory(rows); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const currentUniform = eye === 0 ? rightUniform : leftUniform;
  const currentAxes = eye === 0 ? rightAxes : leftAxes;
  const currentOrtho = eye === 0 ? rightOrtho : leftOrtho;
  const stage: ScreeningStage = !started ? 'prepare' : eye < 2 ? 'active' : 'result';
  const primaryHour = currentAxes[0];
  const orthoHour = primaryHour !== undefined ? ((primaryHour + 2) % 12) + 1 : undefined;
  const hasDiff = !rightUniform || !leftUniform;

  const startTest = () => {
    guided.reset(); guided.advance(); setRightUniform(true); setLeftUniform(true);
    setRightAxes([]); setLeftAxes([]); setRightOrtho(true); setLeftOrtho(true);
    setMeasurementId(null); setSaveError(null);
  };

  const toggleHour = (h: number) => {
    if (eye === 0) { setRightUniform(false); setRightAxes((prev) => prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h].sort((a, b) => a - b)); }
    else { setLeftUniform(false); setLeftAxes((prev) => prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h].sort((a, b) => a - b)); }
  };

  const setUniform = (uniform: boolean) => {
    if (eye === 0) { setRightUniform(uniform); if (uniform) setRightAxes([]); }
    else { setLeftUniform(uniform); if (uniform) setLeftAxes([]); }
  };

  const persistResult = async () => {
    const id = measurementId ?? createUuidV4(); setMeasurementId(id); setSaving(true); setSaveError(null);
    const consistent = (rightUniform || rightOrtho) && (leftUniform || leftOrtho);
    try {
      const [rightImg, leftImg] = await Promise.all([svgToJpegDataUrl(dialSvg(rightUniform ? [] : rightAxes), 160), svgToJpegDataUrl(dialSvg(leftUniform ? [] : leftAxes), 160)]);
      await saveMeasurementRecord({
        id, instrument_id: 'astigmatism', source_type: 'astigmatic_dial_response',
        measured_at: new Date().toISOString(), protocol_version: 'astigmatism-dial-2.0', algorithm_version: 'astigmatism-ortho-2.0',
        quality_status: consistent ? 'indicative' : 'fair',
        result: { right_uniform: rightUniform, right_darker_axes: rightUniform ? [] : rightAxes, left_uniform: leftUniform, left_darker_axes: leftUniform ? [] : leftAxes, right_ortho_confirmed: rightUniform ? true : rightOrtho, left_ortho_confirmed: leftUniform ? true : leftOrtho, uses_corrective_lens: usesLens, answer_sheet: buildAstigmatismAnswerSheet({ uniform: rightUniform, axes: rightAxes, orthoConfirmed: rightUniform ? true : rightOrtho }, { uniform: leftUniform, axes: leftAxes, orthoConfirmed: leftUniform ? true : leftOrtho }, usesLens, { right: rightImg, left: leftImg }) },
        metadata: { platform: 'web', viewing_distance_cm: 45, reliability_grade: consistent ? 'medium' : 'low' },
      });
      await loadHistory();
    } catch (err) { setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.'); }
    finally { setSaving(false); }
  };

  const confirmEyeStep = async () => {
    if (!currentUniform && currentAxes.length === 0) { setSaveError('Pilih minimal satu arah jam yang lebih gelap, atau pilih semua garis seragam.'); return; }
    setSaveError(null);
    guided.advance();
    if (eye === 0) return;
    await persistResult();
  };

  const deleteHistoryItem = async (id: string) => { await deleteMeasurementRecord(id); await loadHistory(); };

  return {
    guided, usesLens, setUsesLens, started, eye, stage,
    rightUniform, leftUniform, rightAxes, leftAxes, rightOrtho, leftOrtho, setRightOrtho, setLeftOrtho,
    currentUniform, currentAxes, currentOrtho, primaryHour, orthoHour, hasDiff,
    saving, saveError, measurementId, history,
    startTest, toggleHour, setUniform, persistResult, confirmEyeStep, deleteHistoryItem,
  };
}
