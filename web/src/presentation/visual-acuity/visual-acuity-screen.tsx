'use client';

import { useRef, useState } from 'react';
import { CSRF_HEADER } from '@/core/security/csrf';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';

const levels = [1, 0.8, 0.6, 0.4, 0.2, 0];
const dirs = ['up', 'right', 'down', 'left'] as const;
type Direction = (typeof dirs)[number];
type Eye = 'right' | 'left';

interface RecordItem {
  id: string;
  measured_at: string;
  result: Record<string, number>;
}

interface ResultSummary {
  rightCorrect: number;
  rightTrials: number;
  leftCorrect: number;
  leftTrials: number;
  rightBest: number | null;
  leftBest: number | null;
}

function randomDirection(): Direction {
  return dirs[Math.floor(Math.random() * dirs.length)] ?? 'up';
}

function TumblingE({ direction, size }: { direction: Direction; size: number }) {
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

function LandoltC({ direction, size }: { direction: Direction; size: number }) {
  const angle = { right: 0, down: 90, left: 180, up: 270 }[direction];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Simbol Landolt C" role="img">
      <g transform={`rotate(${angle} 50 50)`}>
        <circle
          cx="50"
          cy="50"
          r="40"
          fill="none"
          stroke="currentColor"
          strokeWidth="20"
          strokeDasharray="226 30"
          strokeDashoffset="-15"
        />
      </g>
    </svg>
  );
}

export function VisualAcuityScreen() {
  const [optotype, setOptotype] = useState<'tumbling_e' | 'landolt_c'>('tumbling_e');
  const [calibrationFraction, setCalibrationFraction] = useState(0.42);
  const [calibrationPxPerMm, setCalibrationPxPerMm] = useState<number | null>(null);
  const calibrationLineRef = useRef<HTMLDivElement>(null);
  const [eye, setEye] = useState<Eye | 'done'>('right');
  const [eyeStarted, setEyeStarted] = useState(false);
  const [level, setLevel] = useState(0);
  const [trial, setTrial] = useState(0);
  const [levelCorrect, setLevelCorrect] = useState(0);
  const [rightCorrect, setRightCorrect] = useState(0);
  const [leftCorrect, setLeftCorrect] = useState(0);
  const [rightTrials, setRightTrials] = useState(0);
  const [leftTrials, setLeftTrials] = useState(0);
  const [rightBest, setRightBest] = useState<number | null>(null);
  const [leftBest, setLeftBest] = useState<number | null>(null);
  const [direction, setDirection] = useState<Direction>(randomDirection);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const [history, setHistory] = useState<RecordItem[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const optotypeSize = calibrationPxPerMm === null
    ? 0
    : Math.max(1, Math.min(240, 2000 * 0.001454441 * 10 ** (levels[level] ?? 1) * calibrationPxPerMm));

  const saveResult = async (summary?: ResultSummary) => {
    if (calibrationPxPerMm === null) return;
    setSaving(true);
    setSaveError(null);
    const id = measurementId ?? crypto.randomUUID();
    if (!measurementId) setMeasurementId(id);
    const values = summary ?? { rightCorrect, rightTrials, leftCorrect, leftTrials, rightBest, leftBest };
    try {
      const response = await fetch('/api/healty/measurements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
        body: JSON.stringify({
          id,
          instrument_id: 'visual_acuity',
          source_type: 'tumbling_e_response',
          measured_at: new Date().toISOString(),
          protocol_version: 'visual-acuity-0.1',
          algorithm_version: 'tumbling-e-count-0.1',
          quality_status: 'indicative',
          result: {
            right_correct: values.rightCorrect,
            right_trials: values.rightTrials,
            left_correct: values.leftCorrect,
            left_trials: values.leftTrials,
            ...(values.rightBest === null ? {} : { right_logmar_estimate: values.rightBest }),
            ...(values.leftBest === null ? {} : { left_logmar_estimate: values.leftBest }),
            test_distance_mm: 2000,
          },
          metadata: {
            platform: 'web',
            optotype,
            display_calibration_mm: 85.6,
            pixels_per_mm: calibrationPxPerMm,
            test_distance_mm: 2000,
            protocol_note: 'Kartu fisik diukur manual; hasil indikatif non-diagnostik.',
          },
        }),
      });
      if (!response.ok) throw new Error('Hasil belum tersimpan. Pastikan Anda masuk dan koneksi tersedia.');
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Hasil belum tersimpan.');
    } finally {
      setSaving(false);
    }
  };

  const finishEye = async (nextEye: Eye | 'done', summary?: ResultSummary) => {
    setEye(nextEye);
    setEyeStarted(false);
    setLevel(0);
    setTrial(0);
    setLevelCorrect(0);
    if (nextEye === 'done') await saveResult(summary);
  };

  const answer = async (response: Direction) => {
    if (eye === 'done') return;
    const correct = response === direction;
    const currentEye = eye;
    const nextLevelCorrect = levelCorrect + (correct ? 1 : 0);
    if (currentEye === 'right') {
      setRightTrials((value) => value + 1);
      if (correct) setRightCorrect((value) => value + 1);
    } else {
      setLeftTrials((value) => value + 1);
      if (correct) setLeftCorrect((value) => value + 1);
    }
    if (trial < 4) {
      setTrial((value) => value + 1);
      setLevelCorrect(nextLevelCorrect);
      setDirection(randomDirection());
      return;
    }
    const passed = nextLevelCorrect >= 4;
    if (passed) {
      if (currentEye === 'right') setRightBest(levels[level] ?? 1);
      else setLeftBest(levels[level] ?? 1);
    }
    if (passed && level < levels.length - 1) {
      setLevel((value) => value + 1);
      setTrial(0);
      setLevelCorrect(0);
      setDirection(randomDirection());
      return;
    }
    if (currentEye === 'right') await finishEye('left');
    else await finishEye('done', {
      rightCorrect,
      rightTrials,
      leftCorrect: leftCorrect + (correct ? 1 : 0),
      leftTrials: leftTrials + 1,
      rightBest,
      leftBest: passed ? levels[level] ?? 1 : leftBest,
    });
  };

  const resetSession = () => {
    setEye('right');
    setEyeStarted(false);
    setLevel(0);
    setTrial(0);
    setLevelCorrect(0);
    setRightCorrect(0);
    setLeftCorrect(0);
    setRightTrials(0);
    setLeftTrials(0);
    setRightBest(null);
    setLeftBest(null);
    setMeasurementId(null);
    setSaveError(null);
  };

  const openHistory = async () => {
    setHistoryError(null);
    try {
      const response = await fetch('/api/healty/measurements?instrument_id=visual_acuity&limit=30', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('Riwayat belum dapat dimuat. Pastikan Anda masuk dan coba lagi.');
      const body = (await response.json()) as { records?: RecordItem[] };
      setHistory(Array.isArray(body.records) ? body.records : []);
    } catch (cause) {
      setHistoryError(cause instanceof Error ? cause.message : 'Riwayat belum dapat dimuat.');
    }
  };

  const deleteHistoryRecord = async (id: string) => {
    try {
      const response = await fetch(`/api/healty/measurements/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { [CSRF_HEADER]: '1' },
      });
      if (!response.ok) throw new Error();
      setHistory((items) => (items ?? []).filter((item) => item.id !== id));
    } catch {
      setHistoryError('Catatan belum dapat dihapus. Coba lagi.');
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <FrostedGlassCard padding="p-5 sm:p-7" className="border border-sky-200/80">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-navy-800" aria-hidden="true">◉</span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
              {optotype === 'landolt_c' ? 'Landolt C' : 'Tumbling E'} · indikatif
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-800">Tes ketajaman penglihatan</h1>
            <p className="mt-2 text-sm leading-relaxed text-text-body">Respons arah dicatat terpisah untuk mata kanan dan kiri. Tes ini belum divalidasi untuk menggantikan pemeriksaan mata dan tidak menentukan penyebab gangguan.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setOptotype('tumbling_e')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${optotype === 'tumbling_e' ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-navy-800 border-slate-200'}`}
              >
                Tumbling E
              </button>
              <button
                type="button"
                onClick={() => setOptotype('landolt_c')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${optotype === 'landolt_c' ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-navy-800 border-slate-200'}`}
              >
                Landolt C
              </button>
            </div>
          </div>
        </div>
        <ul className="mt-5 grid gap-2 text-sm text-text-body sm:grid-cols-3">
          <li className="rounded-xl bg-slate-50 p-3">Ukur jarak layar ke mata: <strong>2 meter</strong>.</li>
          <li className="rounded-xl bg-slate-50 p-3">Kalibrasi memakai kartu bank lebar <strong>85,6 mm</strong>.</li>
          <li className="rounded-xl bg-slate-50 p-3">Tutup mata bergantian tanpa menekannya.</li>
        </ul>
      </FrostedGlassCard>

      {calibrationPxPerMm === null ? (
        <FrostedGlassCard padding="p-5 sm:p-7" className="border border-sky-100">
          <h2 className="text-lg font-bold text-navy-800">Kalibrasi ukuran layar</h2>
          <p className="mt-1 text-sm text-text-muted">Tempatkan kartu fisik pada garis dan geser sampai panjangnya sama.</p>
          <div ref={calibrationLineRef} className="mt-7 flex h-10 items-center px-2" aria-label="Area kalibrasi kartu">
            <div className="h-1 rounded-full bg-sky-600" style={{ width: `${calibrationFraction * 100}%` }} />
          </div>
          <label className="mt-3 block text-xs font-semibold text-navy-800" htmlFor="card-calibration">Sesuaikan panjang garis dengan kartu</label>
          <input id="card-calibration" type="range" min="0.25" max="0.82" step="0.001" value={calibrationFraction} onChange={(event) => setCalibrationFraction(Number(event.target.value))} className="mt-2 w-full accent-sky-600" />
          <button type="button" onClick={() => {
            const referenceWidth = calibrationLineRef.current?.clientWidth ?? 0;
            if (referenceWidth > 0) {
              resetSession();
              setCalibrationPxPerMm(referenceWidth * calibrationFraction / 85.6);
            }
          }} className="mt-3 rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white hover:bg-navy-700">Simpan kalibrasi</button>
        </FrostedGlassCard>
      ) : eye === 'done' ? (
        <FrostedGlassCard padding="p-5 sm:p-7" className="border border-sky-100">
          <h2 className="text-xl font-extrabold text-navy-800">Respons tes tersimpan di layar</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-sky-50 p-4"><p className="text-xs text-text-muted">Mata kanan</p><p className="mt-1 text-lg font-bold text-navy-800">{rightCorrect}/{rightTrials} arah benar</p>{rightBest !== null && <p className="mt-1 text-xs text-text-muted">Tahap terkecil konsisten: {rightBest.toFixed(1)} logMAR (estimasi)</p>}</div>
            <div className="rounded-2xl bg-sky-50 p-4"><p className="text-xs text-text-muted">Mata kiri</p><p className="mt-1 text-lg font-bold text-navy-800">{leftCorrect}/{leftTrials} arah benar</p>{leftBest !== null && <p className="mt-1 text-xs text-text-muted">Tahap terkecil konsisten: {leftBest.toFixed(1)} logMAR (estimasi)</p>}</div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-text-body">Estimasi ini bukan nilai pemeriksaan resmi atau diagnosis. Ukuran layar, pencahayaan, jarak, koreksi lensa, dan kondisi mata dapat mengubah hasil.</p>
          {saving && <p className="mt-3 text-sm text-sky-700" role="status">Menyimpan hasil…</p>}
          {saveError && <div className="mt-3"><p className="text-sm text-rose-700" role="alert">{saveError}</p><button type="button" onClick={() => void saveResult()} className="mt-2 text-sm font-bold text-sky-700 underline">Coba simpan lagi</button></div>}
          <a href={`/app/chat?prompt=${encodeURIComponent(`Saya mengisi tes Tumbling E indikatif. Respons arah benar: mata kanan ${rightCorrect}/${rightTrials}, mata kiri ${leftCorrect}/${leftTrials}. Estimasi ini bukan diagnosis dan bukan nilai pemeriksaan resmi. Tolong jelaskan keterbatasan dan kapan saya perlu memeriksakan mata ke tenaga kesehatan.`)}`} className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-sky-800">Bawa ringkasan ke Chat AI</a>
          <button type="button" onClick={() => { setCalibrationPxPerMm(null); resetSession(); }} className="mt-5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-navy-800">Ulangi pemeriksaan</button>
        </FrostedGlassCard>
      ) : (
        <FrostedGlassCard padding="p-5 sm:p-7" className="border border-sky-100">
          {!eyeStarted ? (
            <div>
              <h2 className="text-lg font-bold text-navy-800">Siapkan mata {eye === 'right' ? 'kanan' : 'kiri'}</h2>
              <p className="mt-2 text-sm text-text-body">Tetap pada jarak 2 meter dan tutup mata {eye === 'right' ? 'kiri' : 'kanan'} tanpa menekan.</p>
              <button type="button" onClick={() => { setTrial(0); setLevel(0); setLevelCorrect(0); setDirection(randomDirection()); setEyeStarted(true); }} className="mt-4 rounded-xl bg-navy-800 px-5 py-3 text-sm font-bold text-white">Mulai tes mata {eye === 'right' ? 'kanan' : 'kiri'}</button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-navy-800">Mata {eye === 'right' ? 'kanan' : 'kiri'}</h2><p className="text-xs text-text-muted">Tahap {level + 1}/{levels.length} · {trial + 1}/5</p></div>
              <div className="my-8 flex min-h-44 items-center justify-center overflow-hidden text-navy-800" aria-live="polite">
                {optotype === 'landolt_c' ? (
                  <LandoltC direction={direction} size={optotypeSize} />
                ) : (
                  <TumblingE direction={direction} size={optotypeSize} />
                )}
              </div>
              <p className="text-center text-sm font-medium text-text-body">Ke arah mana bukaan simbol menghadap?</p>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {dirs.map((item) => <button type="button" key={item} onClick={() => void answer(item)} className="min-h-12 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold capitalize text-navy-800 hover:border-sky-400 hover:bg-sky-50">{item === 'up' ? 'Atas' : item === 'right' ? 'Kanan' : item === 'down' ? 'Bawah' : 'Kiri'}</button>)}
              </div>
              <p className="mt-3 text-center text-xs text-text-muted">Jawaban benar pada tahap ini: {levelCorrect} dari 5</p>
            </>
          )}
        </FrostedGlassCard>
      )}

      <FrostedGlassCard padding="p-5" className="border border-slate-200">
        <div className="flex items-center justify-between gap-3"><div><h2 className="font-bold text-navy-800">Riwayat tes penglihatan</h2><p className="mt-1 text-xs text-text-muted">Tersimpan di akun dan bisa dihapus.</p></div><button type="button" onClick={() => void openHistory()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-navy-800">Muat riwayat</button></div>
        {historyError && <p role="alert" className="mt-3 text-sm text-rose-700">{historyError}</p>}
        {history && history.length === 0 && <p className="mt-3 text-sm text-text-muted">Belum ada catatan tersimpan.</p>}
        <ul className="mt-2 divide-y divide-slate-100">{history?.map((record) => <li key={record.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-navy-800">Kanan {record.result.right_correct}/{record.result.right_trials} · Kiri {record.result.left_correct}/{record.result.left_trials}</p><time className="text-xs text-text-muted" dateTime={record.measured_at}>{new Date(record.measured_at).toLocaleString('id-ID')}</time></div><button type="button" onClick={() => void deleteHistoryRecord(record.id)} className="text-xs font-semibold text-rose-700 hover:underline">Hapus</button></li>)}</ul>
      </FrostedGlassCard>
      <p className="text-xs leading-relaxed text-text-muted">Hentikan jika tidak nyaman. Perubahan penglihatan mendadak atau nyeri mata perlu diperiksa tenaga kesehatan.</p>
    </div>
  );
}
