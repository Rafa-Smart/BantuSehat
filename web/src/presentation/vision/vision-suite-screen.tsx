'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CSRF_HEADER } from '@/core/security/csrf';
import {
  CONTRAST_LOG_CS_LEVELS,
  JAEGER_LEVELS,
  contrastGrayChannel,
  jaegerFontSizePx,
  summarizeVisualField,
  type VisionQuadrant,
  type VisualFieldTrial,
} from '@/domain/services/vision-suite';

type VisionTab = 'contrast' | 'amsler' | 'jaeger' | 'duochrome' | 'visual_field';

const CONTRAST_LETTERS = ['C', 'D', 'H', 'K', 'N', 'O', 'R', 'S', 'V', 'Z'] as const;
const QUADRANTS: readonly VisionQuadrant[] = [
  'upper_left',
  'upper_right',
  'lower_left',
  'lower_right',
];

function nowMs(): number {
  return Date.now();
}

function pickRandomLetter(): string {
  const idx = Math.floor(Math.random() * CONTRAST_LETTERS.length);
  return CONTRAST_LETTERS[idx] ?? 'C';
}

function createMeasurementId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `m_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

export function VisionSuiteScreen() {
  const [activeTab, setActiveTab] = useState<VisionTab>('contrast');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Contrast Sensitivity
  const [csEye, setCsEye] = useState<0 | 1>(0);
  const [csLevelIdx, setCsLevelIdx] = useState(0);
  const [csLetter, setCsLetter] = useState('C');
  const [csRightLogCs, setCsRightLogCs] = useState(0);
  const [csLeftLogCs, setCsLeftLogCs] = useState(0);
  const [csDone, setCsDone] = useState(false);

  // Amsler Grid
  const [amslerEye, setAmslerEye] = useState<0 | 1>(0);
  const [amslerUsesLens, setAmslerUsesLens] = useState(false);
  const [amslerRightCells, setAmslerRightCells] = useState<string[]>([]);
  const [amslerLeftCells, setAmslerLeftCells] = useState<string[]>([]);

  // Jaeger Near Vision
  const [calibrationWidthPx, setCalibrationWidthPx] = useState(260);
  const [jaegerRight, setJaegerRight] = useState<number>(5);
  const [jaegerLeft, setJaegerLeft] = useState<number>(5);
  const pixelsPerMm = calibrationWidthPx / 85.6;

  // Duochrome
  const [duoRight, setDuoRight] = useState<'red' | 'green' | 'equal'>('equal');
  const [duoLeft, setDuoLeft] = useState<'red' | 'green' | 'equal'>('equal');

  // Visual Field
  const [vfEye, setVfEye] = useState<0 | 1>(0);
  const [vfRunning, setVfRunning] = useState(false);
  const [vfDone, setVfDone] = useState(false);
  const [vfTrialIdx, setVfTrialIdx] = useState(0);
  const [vfActiveQuadrant, setVfActiveQuadrant] = useState<VisionQuadrant | null>(null);
  const [vfRightMissed, setVfRightMissed] = useState(0);
  const [vfLeftMissed, setVfLeftMissed] = useState(0);
  const [vfRightFp, setVfRightFp] = useState(0);
  const [vfLeftFp, setVfLeftFp] = useState(0);

  const vfTrialsRef = useRef<VisualFieldTrial[]>([]);
  const vfShownAtRef = useRef<number>(0);
  const vfCatchRef = useRef<boolean>(false);
  const vfRespondedRef = useRef<boolean>(false);
  const vfTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vfHideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (vfTimeoutRef.current) clearTimeout(vfTimeoutRef.current);
      if (vfHideTimeoutRef.current) clearTimeout(vfHideTimeoutRef.current);
    };
  }, []);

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
          protocol_version: 'vision-suite-non-diagnostic-0.1',
          algorithm_version: 'vision-suite-0.1',
          quality_status: 'indicative',
          result,
          metadata: {
            platform: 'web',
            protocol_note: 'Pemeriksaan penglihatan lanjutan bersifat indikatif non-diagnostik.',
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

  // Contrast handlers
  const handleContrastAnswer = (readable: boolean) => {
    const level = CONTRAST_LOG_CS_LEVELS[csLevelIdx] ?? 0;
    if (readable) {
      if (csEye === 0) setCsRightLogCs(level);
      else setCsLeftLogCs(level);

      if (csLevelIdx + 1 < CONTRAST_LOG_CS_LEVELS.length) {
        setCsLevelIdx(csLevelIdx + 1);
        setCsLetter(pickRandomLetter());
        return;
      }
    }
    if (csEye === 0) {
      setCsEye(1);
      setCsLevelIdx(0);
      setCsLetter(pickRandomLetter());
    } else {
      setCsDone(true);
    }
  };

  const resetContrast = () => {
    setCsEye(0);
    setCsLevelIdx(0);
    setCsRightLogCs(0);
    setCsLeftLogCs(0);
    setCsDone(false);
    setCsLetter(pickRandomLetter());
  };

  // Amsler handler
  const toggleAmslerCell = (key: string) => {
    const setter = amslerEye === 0 ? setAmslerRightCells : setAmslerLeftCells;
    setter((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  // Visual Field runner
  const runVfTrial = (eye: 0 | 1, idx: number, fpCount: number) => {
    if (idx >= 8) {
      const summary = summarizeVisualField(vfTrialsRef.current, fpCount);
      setVfRunning(false);
      setVfActiveQuadrant(null);
      if (eye === 0) {
        setVfRightMissed(summary.missedCount);
        setVfEye(1);
      } else {
        setVfLeftMissed(summary.missedCount);
        setVfDone(true);
      }
      return;
    }

    vfTimeoutRef.current = setTimeout(() => {
      const isCatch = idx === 3;
      const q = QUADRANTS[idx % QUADRANTS.length] ?? 'upper_left';
      vfCatchRef.current = isCatch;
      vfRespondedRef.current = false;
      vfShownAtRef.current = nowMs();
      setVfActiveQuadrant(isCatch ? null : q);

      vfHideTimeoutRef.current = setTimeout(() => {
        if (!vfCatchRef.current && !vfRespondedRef.current) {
          vfTrialsRef.current.push({ quadrant: q, seen: false, rtMs: null });
        }
        setVfActiveQuadrant(null);
        setVfTrialIdx(idx + 1);
        runVfTrial(eye, idx + 1, fpCount);
      }, 1100);
    }, 850);
  };

  const startVisualField = (eye: 0 | 1) => {
    if (vfTimeoutRef.current) clearTimeout(vfTimeoutRef.current);
    if (vfHideTimeoutRef.current) clearTimeout(vfHideTimeoutRef.current);
    vfTrialsRef.current = [];
    setVfEye(eye);
    setVfDone(false);
    setVfRunning(true);
    setVfTrialIdx(0);
    setVfActiveQuadrant(null);
    if (eye === 0) setVfRightFp(0);
    else setVfLeftFp(0);
    runVfTrial(eye, 0, 0);
  };

  const tapVisualFieldSeen = () => {
    if (!vfRunning || vfRespondedRef.current) return;
    vfRespondedRef.current = true;
    if (vfCatchRef.current || !vfActiveQuadrant) {
      if (vfEye === 0) setVfRightFp((v) => v + 1);
      else setVfLeftFp((v) => v + 1);
      return;
    }
    const rt = Math.max(50, nowMs() - vfShownAtRef.current);
    vfTrialsRef.current.push({ quadrant: vfActiveQuadrant, seen: true, rtMs: rt });
    setVfActiveQuadrant(null);
  };

  const currentLogCs = CONTRAST_LOG_CS_LEVELS[csLevelIdx] ?? 0;
  const currentGray = contrastGrayChannel(currentLogCs);
  const activeAmsler = amslerEye === 0 ? amslerRightCells : amslerLeftCells;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Tes Penglihatan Lanjutan
          </h1>
          <p className="text-sm text-slate-600">
            Suite skrining indikatif non-diagnostik (Kontras, Amsler, Jaeger, Duokrom, Lapang Pandang).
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
        {(
          [
            ['contrast', 'Sensitivitas Kontras'],
            ['amsler', 'Amsler Grid'],
            ['jaeger', 'Baca Dekat (Jaeger)'],
            ['duochrome', 'Duokrom'],
            ['visual_field', 'Lapang Pandang'],
          ] as const
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => {
              setActiveTab(tabId);
              setSaveMessage(null);
              setSaveError(null);
            }}
            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
              activeTab === tabId
                ? 'bg-sky-700 text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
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

      {activeTab === 'contrast' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Sensitivitas Kontras (Pelli-Robson Style)
          </h2>
          <p className="text-sm text-slate-600">
            {csDone
              ? `Selesai! Kanan: ${csRightLogCs.toFixed(2)} logCS · Kiri: ${csLeftLogCs.toFixed(2)} logCS`
              : `Mata ${csEye === 0 ? 'Kanan' : 'Kiri'} · Tingkat ${currentLogCs.toFixed(2)} logCS`}
          </p>

          {!csDone ? (
            <>
              <div className="flex h-36 items-center justify-center rounded-xl border border-slate-200 bg-white">
                <span
                  style={{
                    fontSize: '72px',
                    fontWeight: 700,
                    color: `rgb(${currentGray}, ${currentGray}, ${currentGray})`,
                  }}
                >
                  {csLetter}
                </span>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => handleContrastAnswer(false)}
                  className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  Tidak Terlihat
                </button>
                <button
                  type="button"
                  onClick={() => handleContrastAnswer(true)}
                  className="flex-1 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-800"
                >
                  Terbaca Jelas
                </button>
              </div>
            </>
          ) : (
            <div className="flex gap-3">
              <button
                type="button"
                onClick={resetContrast}
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                Ulangi
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  saveMeasurement(
                    'contrast_sensitivity',
                    'contrast_plate_response',
                    { right_log_cs: csRightLogCs, left_log_cs: csLeftLogCs },
                    'Sensitivitas Kontras',
                  )
                }
                className="flex-1 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50"
              >
                Simpan Hasil Kontras
              </button>
            </div>
          )}
        </section>
      )}

      {activeTab === 'amsler' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Amsler Grid (Makula Sentral)
          </h2>
          <p className="text-sm text-slate-600">
            Fokus pada titik tengah dengan satu mata (~30 cm). Klik kotak jika garis tampak bergelombang atau hilang.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setAmslerEye(0)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                amslerEye === 0 ? 'bg-sky-700 text-white' : 'border border-slate-300 text-slate-700'
              }`}
            >
              Mata Kanan
            </button>
            <button
              type="button"
              onClick={() => setAmslerEye(1)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                amslerEye === 1 ? 'bg-sky-700 text-white' : 'border border-slate-300 text-slate-700'
              }`}
            >
              Mata Kiri
            </button>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={amslerUsesLens}
                onChange={(e) => setAmslerUsesLens(e.target.checked)}
              />
              Menggunakan kacamata koreksi
            </label>
          </div>
          <div className="mx-auto grid w-64 grid-cols-10 border border-slate-700">
            {Array.from({ length: 100 }, (_, idx) => {
              const r = Math.floor(idx / 10);
              const c = idx % 10;
              const key = `R${r}C${c}`;
              const distorted = activeAmsler.includes(key);
              const isCenter = r === 4 && c === 4;
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={`Sel ${key}`}
                  onClick={() => toggleAmslerCell(key)}
                  className={`flex h-6 w-6 items-center justify-center border border-slate-400 ${
                    distorted ? 'bg-amber-300' : 'bg-white'
                  }`}
                >
                  {isCenter && <span className="h-2 w-2 rounded-full bg-black" />}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              saveMeasurement(
                'amsler_grid',
                'amsler_grid_response',
                {
                  right_normal: amslerRightCells.length === 0,
                  left_normal: amslerLeftCells.length === 0,
                  right_distorted_cells: amslerRightCells,
                  left_distorted_cells: amslerLeftCells,
                  uses_corrective_lens: amslerUsesLens,
                },
                'Amsler Grid',
              )
            }
            className="w-full rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50"
          >
            Simpan Hasil Amsler
          </button>
        </section>
      )}

      {activeTab === 'jaeger' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Tes Baca Dekat (Jaeger)
          </h2>
          <p className="text-sm text-slate-600">
            Sesuaikan kotak biru dengan lebar kartu standar (85,6 mm), lalu pilih level teks terkecil yang terbaca jelas pada jarak ~35 cm.
          </p>
          <div className="space-y-2">
            <div
              style={{ width: `${calibrationWidthPx}px` }}
              className="mx-auto flex h-9 items-center justify-center rounded-lg border border-sky-600 bg-sky-50 text-xs font-medium text-sky-900"
            >
              Kartu 85,6 mm
            </div>
            <input
              type="range"
              min={150}
              max={420}
              value={calibrationWidthPx}
              onChange={(e) => setCalibrationWidthPx(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div className="space-y-2">
            {JAEGER_LEVELS.map((j) => (
              <div key={j} className="rounded-lg border border-slate-200 p-2">
                <span className="text-xs font-semibold text-slate-500">J{j}</span>
                <p style={{ fontSize: `${jaegerFontSizePx(j, pixelsPerMm)}px` }}>
                  Kesehatan mata terjaga dengan pemeriksaan rutin.
                </p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-slate-700">Terbaik Kanan</span>
              <select
                value={jaegerRight}
                onChange={(e) => setJaegerRight(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 p-2"
              >
                {JAEGER_LEVELS.map((j) => (
                  <option key={j} value={j}>
                    J{j}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-slate-700">Terbaik Kiri</span>
              <select
                value={jaegerLeft}
                onChange={(e) => setJaegerLeft(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 p-2"
              >
                {JAEGER_LEVELS.map((j) => (
                  <option key={j} value={j}>
                    J{j}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              saveMeasurement(
                'near_vision_jaeger',
                'jaeger_response',
                {
                  right_best_j: jaegerRight,
                  left_best_j: jaegerLeft,
                  pixels_per_mm: Number(pixelsPerMm.toFixed(2)),
                },
                'Baca Dekat Jaeger',
              )
            }
            className="w-full rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50"
          >
            Simpan Hasil Jaeger
          </button>
        </section>
      )}

      {activeTab === 'duochrome' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Tes Duokrom (Keseimbangan Merah-Hijau)
          </h2>
          <div className="grid grid-cols-2 overflow-hidden rounded-xl">
            <div className="flex h-28 items-center justify-center bg-red-600 text-3xl font-extrabold text-black">
              O E
            </div>
            <div className="flex h-28 items-center justify-center bg-green-600 text-3xl font-extrabold text-black">
              O E
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="mb-1 text-sm font-medium text-slate-700">Mata Kanan</p>
              <select
                aria-label="Preferensi Duokrom Kanan"
                value={duoRight}
                onChange={(e) =>
                  setDuoRight(e.target.value as 'red' | 'green' | 'equal')
                }
                className="w-full rounded-lg border border-slate-300 p-2 text-sm"
              >
                <option value="red">Merah Lebih Jelas</option>
                <option value="equal">Sama Jelas</option>
                <option value="green">Hijau Lebih Jelas</option>
              </select>
            </div>
            <div>
              <p className="mb-1 text-sm font-medium text-slate-700">Mata Kiri</p>
              <select
                aria-label="Preferensi Duokrom Kiri"
                value={duoLeft}
                onChange={(e) =>
                  setDuoLeft(e.target.value as 'red' | 'green' | 'equal')
                }
                className="w-full rounded-lg border border-slate-300 p-2 text-sm"
              >
                <option value="red">Merah Lebih Jelas</option>
                <option value="equal">Sama Jelas</option>
                <option value="green">Hijau Lebih Jelas</option>
              </select>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              saveMeasurement(
                'duochrome_balance',
                'duochrome_response',
                { right_preference: duoRight, left_preference: duoLeft },
                'Duokrom',
              )
            }
            className="w-full rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50"
          >
            Simpan Hasil Duokrom
          </button>
        </section>
      )}

      {activeTab === 'visual_field' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Skrining Lapang Pandang Sentral (4 Kuadran)
          </h2>
          <p className="text-sm text-slate-600">
            Fokus pada tanda + di tengah. Klik tombol &quot;Terlihat!&quot; saat titik kuning muncul di sudut layar.
          </p>
          <div className="relative h-56 rounded-xl bg-slate-900">
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl font-bold text-white">
              +
            </span>
            {vfActiveQuadrant === 'upper_left' && (
              <span className="absolute left-6 top-6 h-4 w-4 rounded-full bg-amber-300" />
            )}
            {vfActiveQuadrant === 'upper_right' && (
              <span className="absolute right-6 top-6 h-4 w-4 rounded-full bg-amber-300" />
            )}
            {vfActiveQuadrant === 'lower_left' && (
              <span className="absolute bottom-6 left-6 h-4 w-4 rounded-full bg-amber-300" />
            )}
            {vfActiveQuadrant === 'lower_right' && (
              <span className="absolute bottom-6 right-6 h-4 w-4 rounded-full bg-amber-300" />
            )}
          </div>
          {!vfRunning && !vfDone ? (
            <button
              type="button"
              onClick={() => startVisualField(vfEye)}
              className="w-full rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-800"
            >
              {vfEye === 0 ? 'Mulai Mata Kanan' : 'Lanjut Mata Kiri'}
            </button>
          ) : vfRunning ? (
            <button
              type="button"
              onClick={tapVisualFieldSeen}
              className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              Terlihat! ({vfTrialIdx + 1}/8)
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-slate-700">
                Terlewat: Kanan {vfRightMissed} · Kiri {vfLeftMissed} (False Positive: Ka {vfRightFp}, Ki {vfLeftFp})
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  saveMeasurement(
                    'visual_field_screening',
                    'visual_field_response',
                    {
                      right_missed: vfRightMissed,
                      left_missed: vfLeftMissed,
                      right_false_positives: vfRightFp,
                      left_false_positives: vfLeftFp,
                    },
                    'Lapang Pandang',
                  )
                }
                className="w-full rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50"
              >
                Simpan Hasil Lapang Pandang
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
