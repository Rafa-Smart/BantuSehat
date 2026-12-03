'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  REFERENCE_CARD_WIDTH_MM,
  readDisplayCalibration,
  saveDisplayCalibration,
} from '@/data/measurements/display-calibration-store';
import {
  createUuidV4,
  listMeasurementRecords,
  saveMeasurementRecord,
  type MeasurementRecordDto,
} from '@/data/measurements/measurement-client';
import {
  VisualAcuityStaircase,
  type AcuityDirection,
  type VisualAcuityEyeSummary,
} from '@/domain/services/visual-acuity-staircase';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import {
  BarComparisonChart,
  SparklineTrendChart,
} from '@/presentation/components/screening-charts';
import {
  ScreeningPracticeBanner,
  ScreeningResultCard,
  ScreeningStageStepper,
  type IndicativeStatus,
  type MethodologyReference,
  type ReliabilityGrade,
  type ScreeningStage,
} from '@/presentation/components/screening-flow-shell';

const DIRS: readonly AcuityDirection[] = ['up', 'right', 'down', 'left'];

const METHODOLOGY: MethodologyReference = {
  title: 'Skrining Ketajaman Penglihatan Jarak Jauh',
  protocolSummary:
    'Menggunakan algoritma Adaptive Staircase 1-up 2-down (step 0,1 logMAR dari 1,0 hingga -0,1), ' +
    '2 percobaan latihan, kalibrasi kartu ISO 85,6 mm, crowding bars, dan opsi "Buram/Tidak Jelas".',
  metricNotes:
    'Estimasi logMAR dirata-ratakan dari titik reversal lalu ditampilkan sebagai ekuivalen Snellen; ini bukan hasil refraksi klinis.',
  validationStatus:
    'Tumbling E digunakan dalam skrining komunitas Kemenkes. Implementasi layar dan algoritma BantuSehat belum dibandingkan langsung dengan kartu standar/ETDRS; akurasi versi ini belum diketahui.',
  citations: [
    'Bastawrous A, et al. Peek Acuity Validation Study. JAMA Ophthalmology. 2015.',
    'Ferris FL, et al. ETDRS Visual Acuity Chart Standard. Am J Ophthalmol. 1982.',
  ],
  limitations:
    'Hanya menilai ketajaman jarak jauh, bukan kesehatan mata secara menyeluruh. Kemenkes memakai 6/12 sebagai batas tindak lanjut skrining sederhana. Ukuran optotipe, jarak, koreksi kacamata, kecerahan, dan skala browser dapat memengaruhi hasil.',
};

function randomDirection(avoid?: AcuityDirection): AcuityDirection {
  let next = DIRS[Math.floor(Math.random() * DIRS.length)] ?? 'right';
  if (avoid && next === avoid) {
    next = DIRS[Math.floor(Math.random() * DIRS.length)] ?? 'up';
  }
  return next;
}

function TumblingE({ direction, size }: { direction: AcuityDirection; size: number }) {
  const angle = { up: -90, right: 0, down: 90, left: 180 }[direction];
  return (
    <svg width={size} height={size} viewBox="0 0 5 5" aria-label="Simbol Tumbling E" role="img">
      <g transform={`rotate(${angle} 2.5 2.5)`} fill="currentColor">
        <rect x="0" y="0" width="1" height="5" />
        <rect x="0" y="0" width="5" height="1" />
        <rect x="0" y="2" width="5" height="1" />
        <rect x="0" y="4" width="5" height="1" />
      </g>
    </svg>
  );
}

function LandoltC({ direction, size }: { direction: AcuityDirection; size: number }) {
  const angle = { right: 0, down: 90, left: 180, up: 270 }[direction];
  const r = 40;
  const halfGap = Math.asin(10 / 40);
  const x1 = 50 + r * Math.cos(halfGap);
  const y1 = 50 + r * Math.sin(halfGap);
  const x2 = 50 + r * Math.cos(-halfGap);
  const y2 = 50 + r * Math.sin(-halfGap);
  const arcPath = `M ${x1.toFixed(3)} ${y1.toFixed(3)} A ${r} ${r} 0 1 1 ${x2.toFixed(3)} ${y2.toFixed(3)}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Simbol Landolt C" role="img">
      <g transform={`rotate(${angle} 50 50)`}>
        <path
          d={arcPath}
          fill="none"
          stroke="currentColor"
          strokeWidth="20"
          strokeLinecap="butt"
        />
      </g>
    </svg>
  );
}

function OptotypeDisplay({
  sizePx,
  crowdingBars,
  optotype,
  direction,
}: {
  sizePx: number;
  crowdingBars: boolean;
  optotype: 'tumbling_e' | 'landolt_c';
  direction: AcuityDirection;
}) {
  const barThickness = Math.max(2, Math.min(10, Math.round(sizePx / 5)));
  const gap = Math.max(4, Math.min(24, Math.round(sizePx * 0.5)));
  return (
    <div className="flex min-h-[280px] items-center justify-center rounded-2xl border-2 border-sky-200 bg-white py-4 text-navy-950">
      <div className="flex flex-col items-center">
        {crowdingBars ? (
          <span
            className="block bg-navy-900"
            style={{ width: sizePx, height: barThickness, marginBottom: gap }}
          />
        ) : null}
        <div className="flex items-center">
          {crowdingBars ? (
            <span
              className="block bg-navy-900"
              style={{ width: barThickness, height: sizePx, marginRight: gap }}
            />
          ) : null}
          {optotype === 'landolt_c' ? (
            <LandoltC direction={direction} size={sizePx} />
          ) : (
            <TumblingE direction={direction} size={sizePx} />
          )}
          {crowdingBars ? (
            <span
              className="block bg-navy-900"
              style={{ width: barThickness, height: sizePx, marginLeft: gap }}
            />
          ) : null}
        </div>
        {crowdingBars ? (
          <span
            className="block bg-navy-900"
            style={{ width: sizePx, height: barThickness, marginTop: gap }}
          />
        ) : null}
      </div>
    </div>
  );
}

function AcuityDpad({
  onSelect,
  allowUnsure,
}: {
  onSelect: (dir: AcuityDirection | null) => void;
  allowUnsure: boolean;
}) {
  return (
    <div className="mx-auto flex max-w-xs flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => onSelect('up')}
        className="h-12 w-24 rounded-xl border border-sky-300 bg-white text-sm font-bold text-navy-800 hover:bg-sky-50"
      >
        ↑ Atas
      </button>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSelect('left')}
          className="h-12 w-24 rounded-xl border border-sky-300 bg-white text-sm font-bold text-navy-800 hover:bg-sky-50"
        >
          ← Kiri
        </button>
        {allowUnsure ? (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="h-12 w-20 rounded-xl bg-sky-100 text-xs font-bold text-navy-800 hover:bg-sky-200"
          >
            Buram
          </button>
        ) : (
          <div className="w-20" />
        )}
        <button
          type="button"
          onClick={() => onSelect('right')}
          className="h-12 w-24 rounded-xl border border-sky-300 bg-white text-sm font-bold text-navy-800 hover:bg-sky-50"
        >
          Kanan →
        </button>
      </div>
      <button
        type="button"
        onClick={() => onSelect('down')}
        className="h-12 w-24 rounded-xl border border-sky-300 bg-white text-sm font-bold text-navy-800 hover:bg-sky-50"
      >
        ↓ Bawah
      </button>
    </div>
  );
}

export function VisualAcuityScreen() {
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
  const [stairView, setStairView] = useState({
    currentLogMar: 0.8,
    trialCount: 0,
    reversalCount: 0,
    progressFraction: 0.02,
  });
  const [direction, setDirection] = useState<AcuityDirection>('right');
  const [rightSummary, setRightSummary] = useState<VisualAcuityEyeSummary | null>(null);
  const [leftSummary, setLeftSummary] = useState<VisualAcuityEyeSummary | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const [history, setHistory] = useState<MeasurementRecordDto[]>([]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      const saved = readDisplayCalibration();
      if (!cancelled && saved) setPixelsPerMm(saved.pixelsPerMm);
    });
    listMeasurementRecords('visual_acuity', 15)
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const syncStairView = (sc: VisualAcuityStaircase) => {
    setStairView({
      currentLogMar: sc.currentLogMar,
      trialCount: sc.trialCount,
      reversalCount: sc.reversalCount,
      progressFraction: sc.progressFraction,
    });
  };

  const currentLogMar = stairView.currentLogMar;
  const optotypePx = Math.max(
    6,
    Math.min(200, 2000 * 0.001454441 * 10 ** currentLogMar * (pixelsPerMm ?? 3.8)),
  );

  const handleSaveCalibration = () => {
    const saved = saveDisplayCalibration(calibrationWidthPx / REFERENCE_CARD_WIDTH_MM);
    setPixelsPerMm(saved.pixelsPerMm);
    setShowRecalibrate(false);
  };

  const startPractice = () => {
    setStage('practice');
    setPracticeDone(0);
    setPracticeFeedback(null);
    setDirection(randomDirection());
  };

  const startActive = () => {
    const freshRight = new VisualAcuityStaircase();
    rightStairRef.current = freshRight;
    leftStairRef.current = new VisualAcuityStaircase();
    setEye('right');
    setEyeReady(false);
    setRightSummary(null);
    setLeftSummary(null);
    setMeasurementId(null);
    setSaveError(null);
    setDirection(randomDirection());
    syncStairView(freshRight);
    setStage('active');
  };

  const handlePracticeAnswer = (dir: AcuityDirection | null) => {
    if (dir !== direction) {
      setPracticeFeedback('Belum tepat — cocokkan arah bukaan simbol dengan panah.');
      return;
    }
    const next = practiceDone + 1;
    if (next >= 2) {
      startActive();
    } else {
      setPracticeDone(next);
      setPracticeFeedback('Tepat! Satu percobaan latihan lagi.');
      setDirection(randomDirection(direction));
    }
  };

  const persistResult = async (r: VisualAcuityEyeSummary, l: VisualAcuityEyeSummary) => {
    setSaving(true);
    setSaveError(null);
    const id = measurementId ?? createUuidV4();
    setMeasurementId(id);
    const rel: ReliabilityGrade =
      r.reliabilityGrade === 'low' || l.reliabilityGrade === 'low'
        ? 'low'
        : r.reliabilityGrade === 'medium' || l.reliabilityGrade === 'medium'
          ? 'medium'
          : 'high';
    try {
      await saveMeasurementRecord({
        id,
        instrument_id: 'visual_acuity',
        source_type: 'tumbling_e_response',
        measured_at: new Date().toISOString(),
        protocol_version: 'visual-acuity-staircase-2.0',
        algorithm_version: 'peek-1up2down-logmar-2.0',
        quality_status: rel === 'low' ? 'fair' : 'indicative',
        result: {
          right_correct: r.correct,
          right_trials: r.trials,
          left_correct: l.correct,
          left_trials: l.trials,
          right_logmar_estimate: r.estimatedLogMar,
          left_logmar_estimate: l.estimatedLogMar,
          right_snellen: r.snellenEquivalent,
          left_snellen: l.snellenEquivalent,
          right_reversals: r.reversals,
          left_reversals: l.reversals,
          uses_corrective_lens: usesLens,
          test_distance_mm: 2000,
        },
        metadata: {
          platform: 'web',
          optotype,
          crowding_bars: crowdingBars,
          display_calibration_mm: REFERENCE_CARD_WIDTH_MM,
          pixels_per_mm: pixelsPerMm ?? 3.8,
          reliability_grade: rel,
          protocol_note: 'Adaptive staircase 1-up 2-down; hasil indikatif non-diagnostik.',
        },
      });
      const rows = await listMeasurementRecords('visual_acuity', 15);
      setHistory(rows);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.');
    } finally {
      setSaving(false);
    }
  };

  const handleActiveAnswer = async (dir: AcuityDirection | null) => {
    const sc = eye === 'right' ? rightStairRef.current : leftStairRef.current;
    sc.recordResponse(direction, dir);
    if (!sc.isFinished) {
      syncStairView(sc);
      setDirection(randomDirection(direction));
      return;
    }
    if (eye === 'right') {
      setRightSummary(sc.summarize());
      setEye('left');
      setEyeReady(false);
      setDirection(randomDirection());
      syncStairView(leftStairRef.current);
      return;
    }
    const r = rightSummary ?? rightStairRef.current.summarize();
    const l = sc.summarize();
    setRightSummary(r);
    setLeftSummary(l);
    setStage('result');
    await persistResult(r, l);
  };

  const calibrated = pixelsPerMm !== null && !showRecalibrate;

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
            Penglihatan · Adaptive Staircase
          </p>
          <h1 className="text-2xl font-bold text-navy-800">Tes Ketajaman Penglihatan</h1>
        </div>
        <Link
          href="/app/deteksi-dini"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-slate-50"
        >
          Katalog Tes
        </Link>
      </div>

      <ScreeningStageStepper current={stage} methodology={METHODOLOGY} />

      {stage === 'prepare' ? (
        <div className="space-y-4">
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <h2 className="text-lg font-bold text-navy-800">Persiapan Pengukuran (2 Meter)</h2>
            <ul className="space-y-1.5 text-sm text-text-body">
              <li>• Jaga jarak sekitar 2 meter dari layar dengan ruangan terang tanpa silau.</li>
              <li>• Uji mata kanan dan kiri bergantian; tutup mata lain tanpa menekan kelopak.</li>
              <li>• Gunakan tombol <strong>Buram</strong> bila simbol tidak jelas (hindari menebak acak).</li>
            </ul>
            <div className="flex flex-wrap gap-2">
              {(['tumbling_e', 'landolt_c'] as const).map((op) => (
                <button
                  key={op}
                  type="button"
                  onClick={() => setOptotype(op)}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                    optotype === op
                      ? 'bg-navy-800 text-white'
                      : 'border border-sky-200 bg-white text-navy-800'
                  }`}
                >
                  {op === 'tumbling_e' ? 'Tumbling E' : 'Landolt C'}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 text-sm text-navy-800">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={crowdingBars}
                  onChange={(e) => setCrowdingBars(e.target.checked)}
                />
                Aktifkan bingkai optotipe (opsional; belum divalidasi klinis)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={usesLens}
                  onChange={(e) => setUsesLens(e.target.checked)}
                />
                Menggunakan kacamata / lensa kontak
              </label>
            </div>
          </FrostedGlassCard>

          <FrostedGlassCard padding="p-6" className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-navy-800">Kalibrasi Kartu Standar (85,6 mm)</h3>
              {calibrated ? (
                <button
                  type="button"
                  onClick={() => setShowRecalibrate(true)}
                  className="text-xs font-bold text-sky-700 hover:underline"
                >
                  Kalibrasi Ulang
                </button>
              ) : null}
            </div>
            {calibrated ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  Layar terkalibrasi ({pixelsPerMm.toFixed(2)} px/mm) &amp; tersimpan untuk semua tes mata.
                </div>
                <button
                  type="button"
                  onClick={startPractice}
                  className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700"
                >
                  Lanjut ke Latihan Singkat (2x)
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-text-muted">
                  Tempelkan kartu ATM/KTP (85,6 mm) ke layar, lalu geser slider sampai kotak sama lebar.
                </p>
                <div
                  style={{ width: `${calibrationWidthPx}px` }}
                  className="mx-auto flex h-11 items-center justify-center rounded-xl border-2 border-navy-800 bg-sky-100 text-xs font-extrabold text-navy-800"
                >
                  85,6 mm
                </div>
                <input
                  type="range"
                  min={180}
                  max={520}
                  value={calibrationWidthPx}
                  onChange={(e) => setCalibrationWidthPx(Number(e.target.value))}
                  className="w-full"
                />
                <button
                  type="button"
                  onClick={handleSaveCalibration}
                  className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700"
                >
                  Simpan Kalibrasi Layar
                </button>
              </div>
            )}
          </FrostedGlassCard>
        </div>
      ) : null}

      {stage === 'practice' ? (
        <div className="space-y-4">
          <ScreeningPracticeBanner
            message={`Percobaan ${practiceDone + 1}/2: Pilih arah bukaan simbol di layar.`}
            onSkip={startActive}
          />
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <OptotypeDisplay
              sizePx={84}
              crowdingBars={crowdingBars}
              optotype={optotype}
              direction={direction}
            />
            {practiceFeedback ? (
              <p className="text-center text-sm font-semibold text-navy-800">{practiceFeedback}</p>
            ) : null}
            <AcuityDpad onSelect={handlePracticeAnswer} allowUnsure={false} />
          </FrostedGlassCard>
        </div>
      ) : null}

      {stage === 'active' ? (
        !eyeReady ? (
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
              Langkah {eye === 'right' ? '1' : '2'} dari 2
            </p>
            <h2 className="text-xl font-bold text-navy-800">
              Siapkan {eye === 'right' ? 'Mata Kanan' : 'Mata Kiri'}
            </h2>
            <p className="text-sm text-text-body">
              Tutup mata {eye === 'right' ? 'kiri' : 'kanan'} tanpa menekan kelopak. Jaga jarak 2 meter.
            </p>
            <button
              type="button"
              onClick={() => setEyeReady(true)}
              className="w-full rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700"
            >
              Mulai Uji {eye === 'right' ? 'Mata Kanan' : 'Mata Kiri'}
            </button>
          </FrostedGlassCard>
        ) : (
          <FrostedGlassCard padding="p-6" className="space-y-4">
            <div className="flex items-center justify-between text-xs font-bold text-navy-800">
              <span>
                {eye === 'right' ? 'Mata Kanan' : 'Mata Kiri'} · {currentLogMar.toFixed(1)} logMAR
              </span>
              <span className="text-text-muted">
                Uji #{stairView.trialCount + 1} · Reversal {stairView.reversalCount}/4
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
              <div
                className="h-full rounded-full bg-sky-600 transition-all"
                style={{ width: `${Math.round(stairView.progressFraction * 100)}%` }}
              />
            </div>
            <OptotypeDisplay
              sizePx={optotypePx}
              crowdingBars={crowdingBars}
              optotype={optotype}
              direction={direction}
            />
            <AcuityDpad onSelect={(d) => void handleActiveAnswer(d)} allowUnsure />
          </FrostedGlassCard>
        )
      ) : null}

      {stage === 'result' && rightSummary && leftSummary ? (
        (() => {
          const worst = Math.max(rightSummary.estimatedLogMar, leftSummary.estimatedLogMar);
          const rel: ReliabilityGrade =
            rightSummary.reliabilityGrade === 'low' || leftSummary.reliabilityGrade === 'low'
              ? 'low'
              : rightSummary.reliabilityGrade === 'medium' || leftSummary.reliabilityGrade === 'medium'
                ? 'medium'
                : 'high';
          const status: IndicativeStatus =
            worst < 0.20 && rel !== 'low'
              ? 'normal'
              : worst < 0.30
                ? 'monitor'
                : 'consult';
          const trend = history
            .map((h) => Number(h.result.right_logmar_estimate))
            .filter((v) => Number.isFinite(v))
            .reverse();
          const summaryText =
            `Ketajaman Penglihatan (Indikatif): Ka ${rightSummary.snellenEquivalent} (${rightSummary.estimatedLogMar.toFixed(2)} logMAR) · ` +
            `Ki ${leftSummary.snellenEquivalent} (${leftSummary.estimatedLogMar.toFixed(2)} logMAR) · ` +
            `Optotype: ${optotype} · Koreksi lensa: ${usesLens ? 'ya' : 'tidak'}`;
          return (
            <ScreeningResultCard
              title="Hasil Ketajaman Penglihatan Adaptif"
              status={status}
              reliability={rel}
              reliabilityNote={`Konsistensi respons sesi · reversal Ka ${rightSummary.reversals}, Ki ${leftSummary.reversals}`}
              metrics={[
                {
                  label: 'Mata Kanan',
                  value: rightSummary.snellenEquivalent,
                  sublabel: `${rightSummary.estimatedLogMar.toFixed(2)} logMAR`,
                },
                {
                  label: 'Mata Kiri',
                  value: leftSummary.snellenEquivalent,
                  sublabel: `${leftSummary.estimatedLogMar.toFixed(2)} logMAR`,
                },
                {
                  label: 'Total Uji',
                  value: String(rightSummary.trials + leftSummary.trials),
                  sublabel: `Buram: ${rightSummary.unsureCount + leftSummary.unsureCount}`,
                },
              ]}
              chart={
                <div className="space-y-3">
                  <BarComparisonChart
                    title="Ketajaman Relatif Kanan vs Kiri"
                    items={[
                      {
                        label: `Mata Kanan (${rightSummary.snellenEquivalent})`,
                        value: Math.max(0.1, 1.1 - rightSummary.estimatedLogMar),
                        maxValue: 1.2,
                        valueText: `${rightSummary.estimatedLogMar.toFixed(2)} logMAR`,
                        colorClass: 'bg-sky-600',
                      },
                      {
                        label: `Mata Kiri (${leftSummary.snellenEquivalent})`,
                        value: Math.max(0.1, 1.1 - leftSummary.estimatedLogMar),
                        maxValue: 1.2,
                        valueText: `${leftSummary.estimatedLogMar.toFixed(2)} logMAR`,
                        colorClass: 'bg-navy-800',
                      },
                    ]}
                  />
                  {trend.length >= 2 ? (
                    <SparklineTrendChart
                      title="Tren logMAR Mata Kanan"
                      values={trend}
                      unit="logMAR"
                    />
                  ) : null}
                </div>
              }
              interpretation={
                status === 'consult'
                  ? 'Estimasi pada salah satu mata mencapai atau melewati ambang tindak lanjut 6/12 (≥0,30 logMAR). Ulangi dengan kondisi jarak 2 meter dan pencahayaan baik, lalu lakukan pemeriksaan mata di Puskesmas/tenaga kesehatan.'
                  : status === 'monitor'
                    ? 'Estimasi berada di zona pemantauan (0,20–0,29 logMAR atau konsistensi respons sesi rendah). Ulangi tes pada jarak 2 meter yang stabil atau periksa ke tenaga kesehatan bila penglihatan jarak jauh terasa kabur.'
                    : 'Estimasi kedua mata berada di bawah ambang penurunan bermakna (<0,20 logMAR) dengan konsistensi sesi memadai. Hasil ini tetap bersifat indikatif dan tidak menyingkirkan gangguan mata atau menggantikan pemeriksaan lengkap.'
              }
              whenToSeeDoctor="Segera cari pertolongan bila penglihatan turun mendadak, mata nyeri hebat, muncul kilatan/bayangan seperti tirai, atau lapang pandang hilang. Hasil tes mandiri yang baik tidak menyingkirkan masalah mata."
              shareableSummary={summaryText}
              chatHandoff={{
                instrumentTab: 'visual_acuity',
                instrumentLabel: 'Ketajaman Penglihatan',
                summary: summaryText,
                measurementId,
              }}
              saving={saving}
              saveError={saveError}
              onRetrySave={() => void persistResult(rightSummary, leftSummary)}
              onRetake={() => setStage('prepare')}
            />
          );
        })()
      ) : null}
    </main>
  );
}
