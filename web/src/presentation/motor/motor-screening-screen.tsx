'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  createUuidV4,
  deleteMeasurementRecord,
  listMeasurementRecords,
  saveMeasurementRecord,
  type MeasurementRecordDto,
} from '@/data/measurements/measurement-client';
import {
  analyzeArchimedesSpiral,
  analyzeFingerTapping,
  computeAsymmetryPct,
  type SpiralPoint,
  type SpiralSummary,
  type TappingSummary,
} from '@/domain/services/motor-assessment';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { AndroidFeatureLockBanner } from '@/presentation/components/android-feature-lock-banner';
import { LockedFeatureTrigger } from '@/presentation/components/locked-feature-trigger';
import { BarComparisonChart } from '@/presentation/components/screening-charts';
import {
  ScreeningResultCard,
  ScreeningStageStepper,
  type MethodologyReference,
  type ScreeningStage,
} from '@/presentation/components/screening-flow-shell';

type MotorTab = 'spiral' | 'tapping';

const METHODOLOGY: MethodologyReference = {
  title: 'Suite Skrining Motorik (Spiral FFT · Dual-Pad Finger Tapping)',
  protocolSummary:
    'Spiral Archimedes memakai proyeksi putaran terdekat + resampling 40 Hz Hann-windowed DFT (3–12 Hz) ' +
    'untuk mendeteksi tremor kinetik per tangan dengan kode warna simpangan lokal. ' +
    'Finger Tapping memakai dua pad bergantian selama 10 detik untuk mengukur laju, kurva kelelahan 5-bin, dan hesitasi.',
  metricNotes:
    'Mean/RMS radial error, puncak Hz tremor, CV kecepatan, kemiringan kelelahan 5-bin, dan persentase asimetri kanan/kiri.',
  citations: [
    'Pullman SL (1998). Spiral analysis for quantifying tremor.',
    'Goetz CG, et al. (2008). MDS-UPDRS Finger Tapping evaluation.',
  ],
  limitations:
    'Bersifat indikatif non-diagnostik. Untuk Posturografi 2D Modified Romberg berbasis sensor IMU, gunakan aplikasi Android BantuSehat.',
};

const CANVAS_SIZE = 264;

function instantSpiralErr(x: number, y: number, cx: number, cy: number): number {
  const dx = x - cx;
  const dy = y - cy;
  const rActual = Math.hypot(dx, dy);
  let angle = Math.atan2(dy, dx);
  if (angle < 0) angle += 2 * Math.PI;
  let best = Infinity;
  for (let k = 0; k <= 2; k += 1) {
    const rIdeal = 8 + 6 * (angle + 2 * Math.PI * k);
    best = Math.min(best, Math.abs(rActual - rIdeal));
  }
  return best;
}

export function MotorScreeningScreen() {
  const [tab, setTab] = useState<MotorTab>('spiral');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [history, setHistory] = useState<MeasurementRecordDto[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const lastSaveRef = useRef<{
    id: string;
    instrument_id: 'spiral_drawing' | 'finger_tapping';
    source_type: 'touch_spiral' | 'touch_tapping';
    result: Record<string, unknown>;
    metadata: Record<string, unknown>;
  } | null>(null);

  // Spiral state
  const [spiralHand, setSpiralHand] = useState<'right' | 'left'>('right');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointsRef = useRef<SpiralPoint[]>([]);
  const drawingRef = useRef(false);
  const [pointCount, setPointCount] = useState(0);
  const [spiralRight, setSpiralRight] = useState<SpiralSummary | null>(null);
  const [spiralLeft, setSpiralLeft] = useState<SpiralSummary | null>(null);
  const [spiralRightPoints, setSpiralRightPoints] = useState(0);
  const [spiralLeftPoints, setSpiralLeftPoints] = useState(0);

  // Dual-pad Finger Tapping state
  const [tapHand, setTapHand] = useState<'right' | 'left'>('right');
  const [tapRunning, setTapRunning] = useState(false);
  const [tapRemaining, setTapRemaining] = useState(10);
  const [expectedPad, setExpectedPad] = useState<0 | 1>(0);
  const [tapCount, setTapCount] = useState(0);
  const tapTimestampsRef = useRef<number[]>([]);
  const tapTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [tapRight, setTapRight] = useState<TappingSummary | null>(null);
  const [tapLeft, setTapLeft] = useState<TappingSummary | null>(null);

  const drawSpiralCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cx = CANVAS_SIZE / 2;
    const cy = CANVAS_SIZE / 2;
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 220; i += 1) {
      const theta = i * ((6 * Math.PI) / 220);
      const r = 8 + 6 * theta;
      const x = cx + r * Math.cos(theta);
      const y = cy + r * Math.sin(theta);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();

    const pts = pointsRef.current;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (let i = 1; i < pts.length; i += 1) {
      const p0 = pts[i - 1]!;
      const p1 = pts[i]!;
      const err = instantSpiralErr(p1.x, p1.y, cx, cy);
      ctx.strokeStyle = err <= 6 ? '#16a34a' : err <= 14 ? '#d97706' : '#e11d48';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  };

  useEffect(() => {
    drawSpiralCanvas();
    return () => {
      if (tapTimerRef.current) clearInterval(tapTimerRef.current);
    };
  }, [tab, spiralHand]);

  const loadHistory = async () => {
    setHistoryError(null);
    try {
      const [sp, tp, romberg] = await Promise.all([
        listMeasurementRecords('spiral_drawing', 6),
        listMeasurementRecords('finger_tapping', 6),
        listMeasurementRecords('balance_romberg', 6),
      ]);
      const merged = [...sp, ...tp, ...romberg].sort((a, b) => b.measured_at.localeCompare(a.measured_at));
      setHistory(merged);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Gagal memuat riwayat.');
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleDeleteHistory = async (id: string) => {
    try {
      await deleteMeasurementRecord(id);
      setHistory((prev) => (prev ? prev.filter((item) => item.id !== id) : prev));
    } catch {
      setHistoryError('Gagal menghapus riwayat.');
    }
  };

  const persistMotorMeasurement = async (payload: {
    id: string;
    instrument_id: 'spiral_drawing' | 'finger_tapping';
    source_type: 'touch_spiral' | 'touch_tapping';
    result: Record<string, unknown>;
    metadata: Record<string, unknown>;
  }) => {
    lastSaveRef.current = payload;
    setSaving(true);
    setSaveError(null);
    try {
      await saveMeasurementRecord({
        id: payload.id,
        instrument_id: payload.instrument_id,
        source_type: payload.source_type,
        measured_at: new Date().toISOString(),
        protocol_version: 'motor-suite-v2.0',
        algorithm_version: 'motor-kinematics-2.0',
        quality_status: 'indicative',
        result: payload.result,
        metadata: payload.metadata,
      });
      await loadHistory();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil motorik.');
    } finally {
      setSaving(false);
    }
  };

  const retrySaveLastResult = async () => {
    if (!lastSaveRef.current) return;
    await persistMotorMeasurement(lastSaveRef.current);
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore in synthetic tests
      }
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE;
    drawingRef.current = true;
    pointsRef.current = [{ x, y, timestampMs: Date.now() }];
    setPointCount(1);
    drawSpiralCanvas();
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE;
    pointsRef.current.push({ x, y, timestampMs: Date.now() });
    setPointCount(pointsRef.current.length);
    drawSpiralCanvas();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const analyzeAndSaveSpiral = async () => {
    if (pointsRef.current.length < 10) return;
    const summary = analyzeArchimedesSpiral(
      pointsRef.current,
      CANVAS_SIZE / 2,
      CANVAS_SIZE / 2,
    );
    if (summary.durationMs < 500) {
      setSaveError(
        'Tarikan spiral terlalu cepat (< 0,5 detik). Gambarlah lebih perlahan agar tremor dapat dianalisis.',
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

    await persistMotorMeasurement({
      id: createUuidV4(),
      instrument_id: 'spiral_drawing',
      source_type: 'touch_spiral',
      result: {
        hand_side: spiralHand,
        mean_radial_error_px: summary.meanRadialErrorPx,
        rms_radial_error_px: summary.rmsRadialErrorPx,
        max_radial_error_px: summary.maxRadialErrorPx,
        duration_ms: summary.durationMs,
        mean_speed_px_s: summary.meanSpeedPxPerSec,
        speed_cv_pct: summary.speedCvPct,
        dominant_tremor_hz: summary.dominantTremorHz,
        tremor_band_ratio: summary.tremorBandRatio,
        ...(asym != null ? { asymmetry_pct: asym } : {}),
      },
      metadata: {
        platform: 'web',
        hand_side: spiralHand,
        point_count: capturedCount,
        reliability_grade: capturedCount >= 40 ? 'high' : 'medium',
      },
    });
  };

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

    await persistMotorMeasurement({
      id: createUuidV4(),
      instrument_id: 'finger_tapping',
      source_type: 'touch_tapping',
      result: {
        hand_side: tapHand,
        total_taps: summary.totalTaps,
        frequency_hz: summary.frequencyHz,
        mean_iti_ms: summary.meanItiMs,
        iti_cv_pct: summary.itiCvPct,
        fatigue_ratio: summary.fatigueRatio,
        fatigue_slope_per_bin: summary.fatigueSlopePerBin,
        hesitation_count: summary.hesitationCount,
        bin_counts_5: summary.binCounts5,
        ...(asym != null ? { asymmetry_pct: asym } : {}),
      },
      metadata: {
        platform: 'web',
        hand_side: tapHand,
        reliability_grade: summary.totalTaps >= 12 ? 'high' : 'medium',
      },
    });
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

  const activeSpiral = spiralHand === 'right' ? spiralRight : spiralLeft;
  const spiralAsym =
    spiralRight && spiralLeft
      ? computeAsymmetryPct(spiralRight.meanRadialErrorPx, spiralLeft.meanRadialErrorPx)
      : null;
  const activeTap = tapHand === 'right' ? tapRight : tapLeft;
  const tapAsym =
    tapRight && tapLeft ? computeAsymmetryPct(tapRight.totalTaps, tapLeft.totalTaps) : null;

  const currentStage: ScreeningStage =
    tab === 'spiral'
      ? activeSpiral
        ? 'result'
        : pointCount > 0
          ? 'active'
          : 'prepare'
      : tapRunning
        ? 'active'
        : activeTap
          ? 'result'
          : 'prepare';

  return (
    <div className="mx-auto max-w-3xl space-y-5 py-4">
      <ScreeningStageStepper
        current={currentStage}
        methodology={METHODOLOGY}
        includePractice={false}
      />

      <AndroidFeatureLockBanner
        variant="companion"
        title="Pengukuran Keseimbangan Romberg tersedia di Android"
        description="Web mendukung tugas spiral dan finger tapping. Pengukuran Romberg memerlukan sensor gerak ponsel Android; riwayat yang tersimpan ke akun dapat dimuat pada halaman ini."
        highlights={['Sensor IMU Android', 'Riwayat akun dapat dibuka di web']}
        manualOpenInstructions="Jika aplikasi sudah terpasang, buka BantuSehat di Android → Deteksi dini → Motorik & keseimbangan."
      />

      <LockedFeatureTrigger
        title="Tes Keseimbangan Romberg 2D (Sensor IMU)"
        buttonLabel="Mulai Tes Romberg"
        description="Pengukuran keseimbangan Romberg membutuhkan sensor gerak (akselerometer & giroskop) di aplikasi Flutter Android."
        highlights={[
          'Sensor gerak ponsel Android (sensors_plus)',
          'Tugas Spiral & Finger Tapping tetap dapat dijalankan di Web',
        ]}
      />

      <FrostedGlassCard padding="p-6" className="space-y-3">
        <h1 className="text-xl font-bold text-navy-800">
          Skrining Motorik &amp; Koordinasi (Indikatif)
        </h1>
        <p className="text-sm leading-relaxed text-text-muted">
          Mengukur kestabilan gerak halus via Spiral Archimedes v2 (analisis spektral FFT 3–12 Hz)
          dan kecepatan ritme jari via Dual-Pad Finger Tapping 10 detik. Bersifat indikatif
          non-diagnostik. Untuk tes keseimbangan Romberg 2D berbasis sensor IMU, buka aplikasi Android melalui petunjuk di atas.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              if (tapTimerRef.current) {
                clearInterval(tapTimerRef.current);
                tapTimerRef.current = null;
              }
              setTapRunning(false);
              setTab('spiral');
            }}
            className={`rounded-xl border px-4 py-2 text-xs font-bold ${
              tab === 'spiral'
                ? 'border-navy-800 bg-navy-800 text-white'
                : 'border-sky-200 bg-white text-navy-800'
            }`}
          >
            Spiral Archimedes
          </button>
          <button
            type="button"
            onClick={() => setTab('tapping')}
            className={`rounded-xl border px-4 py-2 text-xs font-bold ${
              tab === 'tapping'
                ? 'border-navy-800 bg-navy-800 text-white'
                : 'border-sky-200 bg-white text-navy-800'
            }`}
          >
            Finger Tapping (10s)
          </button>
        </div>
      </FrostedGlassCard>

      {tab === 'spiral' ? (
        <div className="space-y-4">
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-navy-800">
                Gambar Spiral Archimedes (Kode Warna Error &amp; FFT)
              </h2>
              <div className="flex gap-2">
                {(['right', 'left'] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => {
                      setSpiralHand(h);
                      pointsRef.current = [];
                      setPointCount(0);
                    }}
                    className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                      spiralHand === h
                        ? 'border-sky-600 bg-sky-600 text-white'
                        : 'border-slate-200 bg-white text-navy-800'
                    }`}
                  >
                    {h === 'right'
                      ? spiralRight
                        ? 'Kanan ✓'
                        : 'Tangan Kanan'
                      : spiralLeft
                        ? 'Kiri ✓'
                        : 'Tangan Kiri'}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-text-muted">
              Ikuti garis spiral dari pusat ke luar dalam satu tarikan halus. Hijau (&lt;6 px),
              kuning (6–14 px), merah (&gt;14 px).
            </p>
            <div className="flex justify-center">
              <canvas
                ref={canvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="touch-none rounded-2xl border-2 border-sky-200 bg-white shadow-xs"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={pointCount === 0}
                onClick={() => {
                  pointsRef.current = [];
                  setPointCount(0);
                  drawSpiralCanvas();
                }}
                className="flex-1 rounded-xl border border-slate-300 py-2.5 text-xs font-bold text-navy-800 disabled:opacity-40"
              >
                Ulangi Gambar
              </button>
              <button
                type="button"
                disabled={pointCount < 10}
                onClick={() => void analyzeAndSaveSpiral()}
                className="flex-1 rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white disabled:opacity-40"
              >
                Analisis &amp; Simpan
              </button>
            </div>
          </FrostedGlassCard>

          {activeSpiral ? (
            <ScreeningResultCard
              title={`Hasil Spiral Archimedes (${spiralHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'})`}
              status={activeSpiral.meanRadialErrorPx <= 12 ? 'normal' : 'monitor'}
              reliability={
                (spiralHand === 'right' ? spiralRightPoints : spiralLeftPoints) >= 40
                  ? 'high'
                  : 'medium'
              }
              reliabilityNote="Proyeksi putaran terdekat + Hann DFT (3–12 Hz)"
              metrics={[
                {
                  label: 'Error Radial',
                  value: `${activeSpiral.meanRadialErrorPx} px`,
                  sublabel: `RMS ${activeSpiral.rmsRadialErrorPx} px`,
                },
                {
                  label: 'Tremor Dominan',
                  value: activeSpiral.dominantTremorHz > 0 ? `${activeSpiral.dominantTremorHz} Hz` : '—',
                  sublabel: `Pita 3–12 Hz: ${Math.round(activeSpiral.tremorBandRatio * 100)}%`,
                },
                {
                  label: 'CV Kecepatan',
                  value: `${activeSpiral.speedCvPct}%`,
                  sublabel: `${activeSpiral.meanSpeedPxPerSec} px/dtk`,
                },
                ...(spiralAsym != null
                  ? [
                      {
                        label: 'Asimetri Ka/Ki',
                        value: `${spiralAsym}%`,
                        tone: (spiralAsym > 25 ? 'amber' : 'green') as 'amber' | 'green',
                      },
                    ]
                  : []),
              ]}
              interpretation={`Simpangan radial rerata ${activeSpiral.meanRadialErrorPx} px (RMS ${activeSpiral.rmsRadialErrorPx} px) dengan puncak osilasi ${activeSpiral.dominantTremorHz} Hz (pita tremor ${Math.round(activeSpiral.tremorBandRatio * 100)}%).`}
              whenToSeeDoctor="Konsultasikan ke dokter saraf bila getaran tangan mengganggu aktivitas harian seperti menulis atau memegang gelas."
              shareableSummary={`BantuSehat · Spiral (${spiralHand}): Error ${activeSpiral.meanRadialErrorPx} px, Tremor ${activeSpiral.dominantTremorHz} Hz`}
              saving={saving}
              saveError={saveError}
              onRetrySave={() => void retrySaveLastResult()}
              chatHandoff={{
                instrumentTab: 'spiral_drawing',
                instrumentLabel: 'Spiral Archimedes',
                summary: `Spiral (${spiralHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'}): Error ${activeSpiral.meanRadialErrorPx} px (RMS ${activeSpiral.rmsRadialErrorPx} px), Tremor ${activeSpiral.dominantTremorHz} Hz, Pita 3–12 Hz ${Math.round(activeSpiral.tremorBandRatio * 100)}%.`,
                measurementId:
                  lastSaveRef.current?.instrument_id === 'spiral_drawing'
                    ? lastSaveRef.current.id
                    : undefined,
              }}
              onRetake={() => {
                pointsRef.current = [];
                setPointCount(0);
                drawSpiralCanvas();
              }}
            />
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-navy-800">
                Finger Tapping Test (10 Detik · Dual-Pad)
              </h2>
              <div className="flex gap-2">
                {(['right', 'left'] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    disabled={tapRunning}
                    onClick={() => setTapHand(h)}
                    className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                      tapHand === h
                        ? 'border-sky-600 bg-sky-600 text-white'
                        : 'border-slate-200 bg-white text-navy-800'
                    }`}
                  >
                    {h === 'right'
                      ? tapRight
                        ? 'Kanan ✓'
                        : 'Tangan Kanan'
                      : tapLeft
                        ? 'Kiri ✓'
                        : 'Tangan Kiri'}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-text-muted">
              Klik PAD KIRI dan PAD KANAN secara bergantian secepat dan stabil mungkin selama 10 detik.
            </p>
            {!tapRunning ? (
              <button
                type="button"
                onClick={startTapping}
                className="w-full rounded-xl bg-sky-600 py-3 text-sm font-bold text-white hover:bg-sky-700"
              >
                Mulai Tapping 10 Detik ({tapHand === 'right' ? 'Kanan' : 'Kiri'})
              </button>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-rose-600">Sisa: {tapRemaining} detik</span>
                  <span className="text-navy-800">Total: {tapCount} ketukan</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => recordTap(0)}
                    className={`h-32 rounded-2xl text-base font-extrabold text-white transition ${
                      expectedPad === 0 ? 'bg-sky-600 ring-4 ring-sky-200' : 'bg-navy-800'
                    }`}
                  >
                    PAD KIRI
                  </button>
                  <button
                    type="button"
                    onClick={() => recordTap(1)}
                    className={`h-32 rounded-2xl text-base font-extrabold text-white transition ${
                      expectedPad === 1 ? 'bg-teal-600 ring-4 ring-teal-200' : 'bg-navy-800'
                    }`}
                  >
                    PAD KANAN
                  </button>
                </div>
              </div>
            )}
          </FrostedGlassCard>

          {activeTap ? (
            <ScreeningResultCard
              title={`Hasil Finger Tapping (${tapHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'})`}
              status={
                activeTap.fatigueRatio <= 1.25 && activeTap.hesitationCount <= 1
                  ? 'normal'
                  : 'monitor'
              }
              reliability={activeTap.totalTaps >= 12 ? 'high' : 'medium'}
              reliabilityNote="5-bin tempo 2 detik · regresi kelelahan & hesitasi"
              metrics={[
                {
                  label: 'Total & Laju',
                  value: `${activeTap.totalTaps} tap`,
                  sublabel: `${activeTap.frequencyHz} Hz`,
                },
                {
                  label: 'Variabilitas ITI',
                  value: `${activeTap.itiCvPct}%`,
                  sublabel: `Rerata ${activeTap.meanItiMs} ms`,
                },
                {
                  label: 'Rasio Kelelahan',
                  value: `${activeTap.fatigueRatio}×`,
                  sublabel: `Slope ${activeTap.fatigueSlopePerBin} · ${activeTap.hesitationCount} hesitasi`,
                },
                ...(tapAsym != null
                  ? [
                      {
                        label: 'Asimetri Ka/Ki',
                        value: `${tapAsym}%`,
                        tone: (tapAsym > 20 ? 'amber' : 'green') as 'amber' | 'green',
                      },
                    ]
                  : []),
              ]}
              chart={
                <BarComparisonChart
                  title="Distribusi Tempo Ketukan per 2 Detik"
                  items={activeTap.binCounts5.map((cnt, idx) => ({
                    label: `${idx * 2}–${(idx + 1) * 2} detik`,
                    value: cnt,
                    maxValue: Math.max(10, ...activeTap.binCounts5),
                    valueText: `${cnt} tap`,
                    colorClass: idx < 2 ? 'bg-sky-600' : idx < 4 ? 'bg-teal-600' : 'bg-navy-800',
                  }))}
                />
              }
              interpretation={`Mencapai ${activeTap.totalTaps} ketukan dalam 10 detik (${activeTap.frequencyHz} Hz), rasio kelelahan ${activeTap.fatigueRatio}×, dan ${activeTap.hesitationCount} hesitasi.`}
              whenToSeeDoctor="Konsultasikan ke dokter saraf bila gerakan jari terasa kaku, melambat progresif, atau sangat tidak seimbang kiri vs kanan."
              shareableSummary={`BantuSehat · Finger Tapping (${tapHand}): ${activeTap.totalTaps} tap (${activeTap.frequencyHz} Hz)`}
              saving={saving}
              saveError={saveError}
              onRetrySave={() => void retrySaveLastResult()}
              chatHandoff={{
                instrumentTab: 'finger_tapping',
                instrumentLabel: 'Finger Tapping',
                summary: `Finger Tapping (${tapHand === 'right' ? 'Tangan Kanan' : 'Tangan Kiri'}): ${activeTap.totalTaps} ketukan (${activeTap.frequencyHz} Hz), rasio kelelahan ${activeTap.fatigueRatio}×, ${activeTap.hesitationCount} hesitasi.`,
                measurementId:
                  lastSaveRef.current?.instrument_id === 'finger_tapping'
                    ? lastSaveRef.current.id
                    : undefined,
              }}
              onRetake={startTapping}
            />
          ) : null}
        </div>
      )}

      <FrostedGlassCard padding="p-5" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy-800">Riwayat Skrining Motorik</h2>
          <button
            type="button"
            onClick={() => void loadHistory()}
            className="text-xs font-semibold text-sky-700 hover:underline"
          >
            Muat riwayat
          </button>
        </div>
        <p className="text-xs text-text-muted">
          Pengukuran sensor Romberg dilakukan di Android. Riwayat Romberg yang tersimpan ke akun dapat dilihat di sini.
        </p>
        {historyError ? <p className="text-xs text-rose-600">{historyError}</p> : null}
        {history == null ? (
          <LoadingSkeleton variant="list" count={2} label="Memuat riwayat skrining motorik" />
        ) : history.length === 0 ? (
          <p className="text-xs text-text-muted">Belum ada riwayat skrining motorik.</p>
        ) : (
          <ul className="divide-y divide-slate-200/70">
            {history.slice(0, 6).map((item) => {
              const r = item.result;
              const hand = r.hand_side === 'right' ? 'Kanan' : r.hand_side === 'left' ? 'Kiri' : null;
              let label = `${item.instrument_id.replaceAll('_', ' ')}${hand ? ` · ${hand}` : ''}`;
              if (item.instrument_id === 'spiral_drawing') {
                label = `Spiral${hand ? ` (${hand})` : ''} · Error ${String(r.mean_radial_error_px ?? '-')} px, Tremor ${String(r.dominant_tremor_hz ?? '-')} Hz`;
              } else if (item.instrument_id === 'finger_tapping') {
                label = `Finger Tapping${hand ? ` (${hand})` : ''} · ${String(r.total_taps ?? '-')} tap (${String(r.frequency_hz ?? '-')} Hz)`;
              } else if (item.instrument_id === 'balance_romberg') {
                label = `Romberg 2D · Rasio ${String(r.romberg_ratio ?? '-')}× (Area 95% ${String(r.eyes_closed_area95 ?? '-')})`;
              }
              return (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <div>
                  <p className="text-sm font-medium text-navy-800">{label}</p>
                  <p className="text-xs text-text-muted">
                    {item.measured_at.slice(0, 16).replace('T', ' ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteHistory(item.id)}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Hapus
                </button>
              </li>
              );
            })}
          </ul>
        )}
      </FrostedGlassCard>
    </div>
  );
}
