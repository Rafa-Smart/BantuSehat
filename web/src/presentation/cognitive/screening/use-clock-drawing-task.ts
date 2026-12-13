'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { analyzeClockDrawing, type ClockStrokePoint } from '@/domain/services/cognitive-screening';
import type { ReliabilityGrade } from '@/presentation/components/screening-flow-shell';
import { nowMs } from '../cognitive-screening-helpers';
import { clockResultView } from './cognitive-result-views';
import type { SaveCognitiveResult } from './use-cognitive-session';

/** 8. Digital Clock Drawing. */
export function useClockDrawingTask({
  saveCognitiveResult,
  setSaveError,
}: {
  saveCognitiveResult: SaveCognitiveResult;
  setSaveError: (message: string | null) => void;
}) {
  const clockCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clockStrokesRef = useRef<ClockStrokePoint[][]>([]);
  const clockDrawingRef = useRef(false);
  const [clockStrokeCount, setClockStrokeCount] = useState(0);
  const [clockRubric, setClockRubric] = useState<number[]>([]);

  const redrawClockCanvas = () => {
    const canvas = clockCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 10);
    ctx.lineTo(canvas.width / 2, canvas.height - 10);
    ctx.moveTo(10, canvas.height / 2);
    ctx.lineTo(canvas.width - 10, canvas.height / 2);
    ctx.stroke();

    ctx.strokeStyle = '#07394c';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of clockStrokesRef.current) {
      if (s.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(s[0]!.x, s[0]!.y);
      for (let i = 1; i < s.length; i += 1) {
        ctx.lineTo(s[i]!.x, s[i]!.y);
      }
      ctx.stroke();
    }
  };

  const handleClockPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
    const y = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;
    clockDrawingRef.current = true;
    clockStrokesRef.current.push([{ x, y, timestampMs: nowMs() }]);
    setClockStrokeCount(clockStrokesRef.current.length);
    redrawClockCanvas();
  };

  const handleClockPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!clockDrawingRef.current || clockStrokesRef.current.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
    const y = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;
    clockStrokesRef.current[clockStrokesRef.current.length - 1]!.push({
      x,
      y,
      timestampMs: nowMs(),
    });
    redrawClockCanvas();
  };

  const handleClockPointerUp = () => {
    clockDrawingRef.current = false;
  };

  const undoClockStroke = () => {
    clockStrokesRef.current.pop();
    setClockStrokeCount(clockStrokesRef.current.length);
    redrawClockCanvas();
  };

  /** Dipakai tombol Bersihkan dan oleh "Ulangi Tes" saat tugas jam terpilih. */
  const clearClockDrawing = () => {
    clockStrokesRef.current = [];
    setClockStrokeCount(0);
    setClockRubric([]);
    redrawClockCanvas();
  };

  const saveClockDrawing = async () => {
    if (clockStrokesRef.current.length === 0) return;
    const kin = analyzeClockDrawing(clockStrokesRef.current, 270);
    if (kin.strokeCount === 0) {
      setSaveError('Buat minimal satu goresan garis pada kanvas jam (bukan hanya ketukan titik).');
      return;
    }
    const rubricScore = clockRubric.length;
    const rel: ReliabilityGrade = kin.strokeCount >= 6 ? 'high' : 'medium';

    await saveCognitiveResult(
      'clock_drawing',
      {
        stroke_count: kin.strokeCount,
        completion_ms: kin.completionMs,
        ink_time_ratio: kin.inkTimeRatio,
        max_hesitation_ms: kin.maxHesitationMs,
        quadrant_coverage: kin.quadrantCoverage,
        contour_circularity: kin.contourCircularity,
        rubric_score: rubricScore,
      },
      rel,
      clockResultView(kin, rubricScore, rel),
    );
  };

  return {
    clockCanvasRef,
    clockStrokeCount,
    clockRubric,
    setClockRubric,
    handleClockPointerDown,
    handleClockPointerMove,
    handleClockPointerUp,
    undoClockStroke,
    clearClockDrawing,
    saveClockDrawing,
  };
}

export type ClockDrawingTask = ReturnType<typeof useClockDrawingTask>;
