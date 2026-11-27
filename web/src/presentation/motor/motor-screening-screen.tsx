'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CSRF_HEADER } from '@/core/security/csrf';
import {
  analyzeArchimedesSpiral,
  analyzeFingerTapping,
  type SpiralPoint,
  type SpiralSummary,
  type TappingSummary,
} from '@/domain/services/motor-assessment';

type MotorTab = 'spiral' | 'tapping';

function nowMs(): number {
  return Date.now();
}

function createMeasurementId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `m_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

const CANVAS_SIZE = 260;

export function MotorScreeningScreen() {
  const [activeTab, setActiveTab] = useState<MotorTab>('spiral');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Spiral Drawing
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const spiralPointsRef = useRef<SpiralPoint[]>([]);
  const [spiralSummary, setSpiralSummary] = useState<SpiralSummary | null>(null);

  // Finger Tapping
  const [tapHand, setTapHand] = useState<'right' | 'left'>('right');
  const [tapRunning, setTapRunning] = useState(false);
  const [tapSecondsLeft, setTapSecondsLeft] = useState(10);
  const [rightCount, setRightCount] = useState(0);
  const [leftCount, setLeftCount] = useState(0);
  const [rightSummary, setRightSummary] = useState<TappingSummary | null>(null);
  const [leftSummary, setLeftSummary] = useState<TappingSummary | null>(null);
  const rightTapsRef = useRef<number[]>([]);
  const leftTapsRef = useRef<number[]>([]);
  const tapIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const drawSpiralCanvas = (points: readonly SpiralPoint[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const cx = CANVAS_SIZE / 2;
    const cy = CANVAS_SIZE / 2;

    // Reference Archimedes spiral
    ctx.beginPath();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 120; i++) {
      const theta = i * 0.15;
      const r = 8 + 6 * theta;
      const x = cx + r * Math.cos(theta);
      const y = cy + r * Math.sin(theta);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // User trace
    if (points.length >= 2) {
      const first = points[0];
      if (!first) return;
      ctx.beginPath();
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < points.length; i++) {
        const pt = points[i];
        if (pt) ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }
  };

  useEffect(() => {
    if (activeTab === 'spiral') {
      drawSpiralCanvas(spiralPointsRef.current);
    }
  }, [activeTab]);

  useEffect(() => {
    return () => {
      if (tapIntervalRef.current) clearInterval(tapIntervalRef.current);
    };
  }, []);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>): SpiralPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      timestampMs: nowMs(),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDrawingRef.current = true;
    const pt = getPointerPos(e);
    spiralPointsRef.current = [pt];
    setSpiralSummary(null);
    drawSpiralCanvas(spiralPointsRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const pt = getPointerPos(e);
    spiralPointsRef.current.push(pt);
    drawSpiralCanvas(spiralPointsRef.current);
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    setSpiralSummary(
      analyzeArchimedesSpiral(spiralPointsRef.current, CANVAS_SIZE / 2, CANVAS_SIZE / 2),
    );
  };

  const clearSpiral = () => {
    spiralPointsRef.current = [];
    setSpiralSummary(null);
    drawSpiralCanvas([]);
  };

  const startTapping = (hand: 'right' | 'left') => {
    if (tapIntervalRef.current) clearInterval(tapIntervalRef.current);
    setTapHand(hand);
    setTapRunning(true);
    setTapSecondsLeft(10);
    if (hand === 'right') {
      rightTapsRef.current = [];
      setRightCount(0);
      setRightSummary(null);
    } else {
      leftTapsRef.current = [];
      setLeftCount(0);
      setLeftSummary(null);
    }

    tapIntervalRef.current = setInterval(() => {
      setTapSecondsLeft((prev) => {
        if (prev <= 1) {
          if (tapIntervalRef.current) clearInterval(tapIntervalRef.current);
          setTapRunning(false);
          if (hand === 'right') {
            setRightSummary(analyzeFingerTapping(rightTapsRef.current));
          } else {
            setLeftSummary(analyzeFingerTapping(leftTapsRef.current));
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const recordTap = () => {
    if (!tapRunning) return;
    const ts = nowMs();
    if (tapHand === 'right') {
      rightTapsRef.current.push(ts);
      setRightCount(rightTapsRef.current.length);
    } else {
      leftTapsRef.current.push(ts);
      setLeftCount(leftTapsRef.current.length);
    }
  };

  const saveMeasurement = async (
    instrumentId: string,
    sourceType: string,
    result: Record<string, unknown>,
    label: string,
  ) => {
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      const response = await fetch('/api/healty/measurements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER]: '1',
        },
        body: JSON.stringify({
          id: createMeasurementId(),
          instrument_id: instrumentId,
          source_type: sourceType,
          measured_at: new Date().toISOString(),
          protocol_version: 'motor-non-diagnostic-0.1',
          algorithm_version: 'motor-screen-0.1',
          quality_status: 'indicative',
          result,
          metadata: {
            platform: 'web',
            protocol_note: 'Pemeriksaan motorik bersifat indikatif non-diagnostik.',
          },
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail ?? 'Gagal menyimpan hasil.');
      }
      setSaveMessage(`Hasil ${label} tersimpan.`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Skrining Motorik (Spiral &amp; Finger Tapping)
          </h1>
          <p className="text-sm text-slate-600">
            Pemantauan koordinasi gerak &amp; kecepatan ketukan jari non-diagnostik.
          </p>
        </div>
        <Link
          href="/app"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Kembali
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('spiral')}
          className={`rounded-full px-4 py-2 text-sm font-medium ${
            activeTab === 'spiral'
              ? 'bg-sky-700 text-white'
              : 'border border-slate-300 bg-white text-slate-700'
          }`}
        >
          Spiral Archimedes
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tapping')}
          className={`rounded-full px-4 py-2 text-sm font-medium ${
            activeTab === 'tapping'
              ? 'bg-sky-700 text-white'
              : 'border border-slate-300 bg-white text-slate-700'
          }`}
        >
          Finger Tapping (10s)
        </button>
      </div>

      {saveMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          {saveMessage}
        </div>
      )}
      {saveError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
          {saveError}
        </div>
      )}

      {activeTab === 'spiral' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Gambar Spiral Archimedes
          </h2>
          <p className="text-sm text-slate-600">
            Telusuri garis spiral dari titik tengah keluar dengan mouse atau sentuhan tanpa melepas klik.
          </p>
          <div className="flex justify-center">
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="touch-none rounded-xl border border-slate-300 bg-white"
            />
          </div>
          {spiralSummary && (
            <p className="text-sm text-slate-700">
              Error radial rata-rata: {spiralSummary.meanRadialErrorPx} px · Durasi:{' '}
              {spiralSummary.durationMs} ms
            </p>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={clearSpiral}
              className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700"
            >
              Hapus
            </button>
            <button
              type="button"
              disabled={saving || !spiralSummary}
              onClick={() =>
                spiralSummary &&
                saveMeasurement(
                  'spiral_drawing',
                  'touch_spiral',
                  {
                    mean_radial_error_px: spiralSummary.meanRadialErrorPx,
                    max_radial_error_px: spiralSummary.maxRadialErrorPx,
                    duration_ms: spiralSummary.durationMs,
                    mean_speed_px_per_sec: spiralSummary.meanSpeedPxPerSec,
                  },
                  'Spiral Archimedes',
                )
              }
              className="flex-1 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              Simpan Spiral
            </button>
          </div>
        </section>
      )}

      {activeTab === 'tapping' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Finger Tapping Test (10 Detik)
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={tapRunning}
              onClick={() => setTapHand('right')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                tapHand === 'right'
                  ? 'bg-sky-700 text-white'
                  : 'border border-slate-300 text-slate-700'
              }`}
            >
              Tangan Kanan
            </button>
            <button
              type="button"
              disabled={tapRunning}
              onClick={() => setTapHand('left')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                tapHand === 'left'
                  ? 'bg-sky-700 text-white'
                  : 'border border-slate-300 text-slate-700'
              }`}
            >
              Tangan Kiri
            </button>
          </div>
          {!tapRunning ? (
            <button
              type="button"
              onClick={() => startTapping(tapHand)}
              className="w-full rounded-lg border border-sky-700 px-4 py-3 text-sm font-semibold text-sky-800 hover:bg-sky-50"
            >
              Mulai 10 Detik ({tapHand === 'right' ? 'Kanan' : 'Kiri'})
            </button>
          ) : (
            <button
              type="button"
              onClick={recordTap}
              className="h-28 w-full rounded-xl bg-sky-700 text-xl font-bold text-white hover:bg-sky-800"
            >
              KETUK! ({tapHand === 'right' ? rightCount : leftCount}) · {tapSecondsLeft}s
            </button>
          )}
          <p className="text-sm text-slate-700">
            Kanan: {rightSummary?.totalTaps ?? rightCount} ketukan · Kiri:{' '}
            {leftSummary?.totalTaps ?? leftCount} ketukan
          </p>
          <button
            type="button"
            disabled={saving || !rightSummary || !leftSummary}
            onClick={() =>
              rightSummary &&
              leftSummary &&
              saveMeasurement(
                'finger_tapping',
                'touch_tapping',
                {
                  right_taps: rightSummary.totalTaps,
                  left_taps: leftSummary.totalTaps,
                  right_iti_cv_pct: rightSummary.itiCvPct,
                  left_iti_cv_pct: leftSummary.itiCvPct,
                  right_fatigue_ratio: rightSummary.fatigueRatio,
                  left_fatigue_ratio: leftSummary.fatigueRatio,
                },
                'Finger Tapping',
              )
            }
            className="w-full rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            Simpan Hasil Tapping
          </button>
        </section>
      )}
    </main>
  );
}
