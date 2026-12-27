'use client';

import { optotypeSvg } from '@/domain/early-detection/stimulus-svg';
import { svgsToJpegDataUrls } from '@/presentation/early-detection/svg-thumbnail';
import { buildVisualAcuityAnswerSheet } from '@/domain/early-detection/visual-acuity-answer-sheet';
import { useEffect, useRef, useState, useCallback } from 'react';
import {
  REFERENCE_CARD_WIDTH_MM, readDisplayCalibration, saveDisplayCalibration,
  createUuidV4, listMeasurementRecords, saveMeasurementRecord,
} from '@/composition/measurements';
import { VisualAcuityStaircase, type AcuityDirection, type VisualAcuityEyeSummary } from '@/domain/services/visual-acuity-staircase';
import type { ReliabilityGrade, ScreeningStage } from '@/presentation/components/screening-flow-shell';
import type { MeasurementRecordDto } from '@/composition/measurements';

const DIRS: readonly AcuityDirection[] = ['up', 'right', 'down', 'left'];

function randomDirection(avoid?: AcuityDirection): AcuityDirection {
  let next = DIRS[Math.floor(Math.random() * DIRS.length)] ?? 'right';
  if (avoid && next === avoid) next = DIRS[Math.floor(Math.random() * DIRS.length)] ?? 'up';
  return next;
}

/** State, kalibrasi, dan handler layar tes ketajaman penglihatan. */
export function useVisualAcuityScreen() {
  const [stage, setStage] = useState<ScreeningStage>('prepare');
  const [optotype, setOptotype] = useState<'tumbling_e' | 'landolt_c'>('tumbling_e');
  const [crowdingBars, setCrowdingBars] = useState(true);
  const [usesLens, setUsesLens] = useState(false);
  const [calibrationWidthPx, setCalibrationWidthPx] = useState(320);
  const [pixelsPerMm, setPixelsPerMm] = useState<number | null>(null);
  const [showRecalibrate, setShowRecalibrate] = useState(false);
  const [practiceDone, setPracticeDone] = useState(0);
  const [practiceFeedback, setPracticeFeedback] = useState<string | null>(null);
  const [eye, setEye] = useState<'right' | 'left'>('right');
  const [eyeReady, setEyeReady] = useState(false);
  const rightStairRef = useRef<VisualAcuityStaircase>(new VisualAcuityStaircase());
  const leftStairRef = useRef<VisualAcuityStaircase>(new VisualAcuityStaircase());
  const [stairView, setStairView] = useState({ currentLogMar: 0.8, trialCount: 0, reversalCount: 0, progressFraction: 0.02 });
  const [direction, setDirection] = useState<AcuityDirection>('right');
  const [rightSummary, setRightSummary] = useState<VisualAcuityEyeSummary | null>(null);
  const [leftSummary, setLeftSummary] = useState<VisualAcuityEyeSummary | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const [history, setHistory] = useState<MeasurementRecordDto[]>([]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => { const saved = readDisplayCalibration(); if (!cancelled && saved) setPixelsPerMm(saved.pixelsPerMm); });
    listMeasurementRecords('visual_acuity', 15).then((rows) => { if (!cancelled) setHistory(rows); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const syncStairView = (sc: VisualAcuityStaircase) => setStairView({ currentLogMar: sc.currentLogMar, trialCount: sc.trialCount, reversalCount: sc.reversalCount, progressFraction: sc.progressFraction });
  const currentLogMar = stairView.currentLogMar;
  const optotypePx = Math.max(6, Math.min(200, 2000 * 0.001454441 * 10 ** currentLogMar * (pixelsPerMm ?? 3.8)));
  const calibrated = pixelsPerMm !== null && !showRecalibrate;

  const handleSaveCalibration = () => { const saved = saveDisplayCalibration(calibrationWidthPx / REFERENCE_CARD_WIDTH_MM); setPixelsPerMm(saved.pixelsPerMm); setShowRecalibrate(false); };

  const startPractice = () => { setStage('practice'); setPracticeDone(0); setPracticeFeedback(null); setDirection(randomDirection()); };

  const startActive = () => {
    const freshRight = new VisualAcuityStaircase();
    rightStairRef.current = freshRight; leftStairRef.current = new VisualAcuityStaircase();
    setEye('right'); setEyeReady(false); setRightSummary(null); setLeftSummary(null);
    setMeasurementId(null); setSaveError(null); setDirection(randomDirection()); syncStairView(freshRight); setStage('active');
  };

  const handlePracticeAnswer = (dir: AcuityDirection | null) => {
    if (dir !== direction) { setPracticeFeedback('Belum tepat — cocokkan arah bukaan simbol dengan panah.'); return; }
    const next = practiceDone + 1;
    if (next >= 2) { startActive(); } else { setPracticeDone(next); setPracticeFeedback('Tepat! Satu percobaan latihan lagi.'); setDirection(randomDirection(direction)); }
  };

  const persistResult = useCallback(async (r: VisualAcuityEyeSummary, l: VisualAcuityEyeSummary) => {
    setSaving(true); setSaveError(null);
    const id = measurementId ?? createUuidV4(); setMeasurementId(id);
    const rel: ReliabilityGrade = r.reliabilityGrade === 'low' || l.reliabilityGrade === 'low' ? 'low' : r.reliabilityGrade === 'medium' || l.reliabilityGrade === 'medium' ? 'medium' : 'high';
    try {
      const draw = (ts: readonly { expectedDirection: AcuityDirection }[]) => svgsToJpegDataUrls(ts.map((t) => optotypeSvg(optotype, t.expectedDirection)), 56);
      const images = { right: await draw(rightStairRef.current.trials), left: await draw(leftStairRef.current.trials) };
      await saveMeasurementRecord({
        id, instrument_id: 'visual_acuity', source_type: 'tumbling_e_response',
        measured_at: new Date().toISOString(), protocol_version: 'visual-acuity-staircase-2.0', algorithm_version: 'peek-1up2down-logmar-2.0',
        quality_status: rel === 'low' ? 'fair' : 'indicative',
        result: { right_correct: r.correct, right_trials: r.trials, left_correct: l.correct, left_trials: l.trials, right_logmar_estimate: r.estimatedLogMar, left_logmar_estimate: l.estimatedLogMar, right_snellen: r.snellenEquivalent, left_snellen: l.snellenEquivalent, right_reversals: r.reversals, left_reversals: l.reversals, uses_corrective_lens: usesLens, test_distance_mm: 2000, answer_sheet: buildVisualAcuityAnswerSheet(rightStairRef.current.trials, leftStairRef.current.trials, images) },
        metadata: { platform: 'web', optotype, crowding_bars: crowdingBars, display_calibration_mm: REFERENCE_CARD_WIDTH_MM, pixels_per_mm: pixelsPerMm ?? 3.8, reliability_grade: rel, protocol_note: 'Adaptive staircase 1-up 2-down; hasil indikatif non-diagnostik.' },
      });
      setHistory(await listMeasurementRecords('visual_acuity', 15));
    } catch (err) { setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.'); }
    finally { setSaving(false); }
  }, [measurementId, usesLens, optotype, crowdingBars, pixelsPerMm]);

  const handleActiveAnswer = async (dir: AcuityDirection | null) => {
    const sc = eye === 'right' ? rightStairRef.current : leftStairRef.current;
    sc.recordResponse(direction, dir);
    if (!sc.isFinished) { syncStairView(sc); setDirection(randomDirection(direction)); return; }
    if (eye === 'right') { setRightSummary(sc.summarize()); setEye('left'); setEyeReady(false); setDirection(randomDirection()); syncStairView(leftStairRef.current); return; }
    const r = rightSummary ?? rightStairRef.current.summarize(); const l = sc.summarize();
    setRightSummary(r); setLeftSummary(l); setStage('result'); await persistResult(r, l);
  };

  return {
    stage, setStage, optotype, setOptotype, crowdingBars, setCrowdingBars, usesLens, setUsesLens,
    calibrationWidthPx, setCalibrationWidthPx, pixelsPerMm, calibrated, showRecalibrate, setShowRecalibrate,
    practiceDone, practiceFeedback, eye, eyeReady, setEyeReady,
    stairView, direction, rightSummary, leftSummary, saving, saveError, measurementId, history,
    currentLogMar, optotypePx,
    handleSaveCalibration, startPractice, startActive, handlePracticeAnswer, handleActiveAnswer, persistResult,
  };
}
