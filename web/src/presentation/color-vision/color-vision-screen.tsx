'use client';

import { useState } from 'react';
import { CSRF_HEADER } from '@/core/security/csrf';
import {
  buildColorSession,
  ColorPlate,
  ColorScreeningScore,
  rgbToHex,
  scoreColorSession,
} from '@/domain/services/color-plate-generator';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';

interface ColorVisionRecordItem {
  id: string;
  measured_at: string;
  result: {
    plates_total?: number;
    plates_correct?: number;
    control_passed?: boolean;
    screen_outcome?: string;
  };
}

function PlateCanvas({ plate }: { plate: ColorPlate }) {
  return (
    <svg
      width="260"
      height="260"
      viewBox="-1 -1 2 2"
      role="img"
      aria-label="Plat titik berwarna skrining persepsi warna"
      className="mx-auto"
    >
      {plate.dots.map((dot, idx) => (
        <circle
          key={idx}
          cx={dot.x}
          cy={-dot.y}
          r={dot.r}
          fill={rgbToHex(dot.rgb)}
        />
      ))}
    </svg>
  );
}

export function ColorVisionScreen() {
  const [plates, setPlates] = useState<ColorPlate[]>([]);
  const [answers, setAnswers] = useState<Array<number | null>>([]);
  const [seed, setSeed] = useState(0);
  const [started, setStarted] = useState(false);
  const [score, setScore] = useState<ColorScreeningScore | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [history, setHistory] = useState<ColorVisionRecordItem[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const loadHistory = async () => {
    setHistoryError(null);
    try {
      const response = await fetch('/api/healty/measurements?instrument_id=color_vision');
      if (!response.ok) throw new Error('Riwayat skrining warna belum dapat dimuat.');
      const data = await response.json();
      setHistory(Array.isArray(data.records) ? data.records : []);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Gagal memuat riwayat.');
    }
  };

  const startTest = () => {
    const nextSeed = Date.now() % 1000000;
    setSeed(nextSeed);
    setPlates(buildColorSession(nextSeed));
    setAnswers([]);
    setScore(null);
    setSaveError(null);
    setStarted(true);
  };

  const saveResult = async (finalScore: ColorScreeningScore, usedSeed: number) => {
    setSaving(true);
    setSaveError(null);
    try {
      const response = await fetch('/api/healty/measurements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER]: '1',
        },
        body: JSON.stringify({
          id: crypto.randomUUID(),
          instrument_id: 'color_vision',
          source_type: 'color_plate_response',
          measured_at: new Date().toISOString(),
          protocol_version: 'color-plates-0.1',
          algorithm_version: 'color-screen-0.1',
          quality_status: 'indicative',
          result: {
            plates_total: finalScore.platesTotal,
            plates_correct: finalScore.platesCorrect,
            control_passed: finalScore.controlPassed,
            test_total: finalScore.testTotal,
            test_correct: finalScore.testCorrect,
            screen_outcome: finalScore.outcome,
          },
          metadata: { platform: 'web', seed: usedSeed, plate_type: 'procedural_red_green' },
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail ?? 'Gagal menyimpan hasil skrining warna.');
      }
      await loadHistory();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Gagal menyimpan hasil skrining.');
    } finally {
      setSaving(false);
    }
  };

  const answerPlate = async (digit: number | null) => {
    const nextAnswers = [...answers, digit];
    setAnswers(nextAnswers);
    if (nextAnswers.length < plates.length) return;
    const finalScore = scoreColorSession(plates, nextAnswers);
    setScore(finalScore);
    if (finalScore.controlPassed) {
      await saveResult(finalScore, seed);
    }
  };

  const deleteHistoryItem = async (recordId: string) => {
    try {
      const response = await fetch(`/api/healty/measurements/${recordId}`, {
        method: 'DELETE',
        headers: { [CSRF_HEADER]: '1' },
      });
      if (response.ok) {
        setHistory((prev) => (prev ? prev.filter((item) => item.id !== recordId) : prev));
      }
    } catch {
      setHistoryError('Gagal menghapus riwayat.');
    }
  };

  const outcomeText = (s: ColorScreeningScore) => {
    if (s.outcome === 'no_indication') {
      return `Tidak ada indikasi gangguan persepsi warna merah-hijau pada skrining ini (${s.testCorrect}/${s.testTotal} plat uji benar). Hasil ini bukan jaminan.`;
    }
    if (s.outcome === 'possible_indication') {
      return `Ada kemungkinan gangguan persepsi warna merah-hijau (${s.testCorrect}/${s.testTotal} plat uji benar). Ini bukan diagnosis; konsultasikan dengan dokter mata untuk pemeriksaan baku.`;
    }
    return 'Plat kontrol tidak terjawab benar, sehingga hasil tidak valid dan tidak disimpan. Naikkan kecerahan layar, matikan filter warna/mode malam, lalu ulangi.';
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 py-4">
      <FrostedGlassCard className="p-5 space-y-3">
        <h1 className="text-xl font-bold text-navy-800">Skrining Persepsi Warna (Indikatif)</h1>
        <p className="text-sm text-text-muted leading-relaxed">
          Plat titik berwarna buatan BantuSehat (bukan plat Ishihara) untuk melihat apakah angka
          tersembunyi terbaca. Bukan alat diagnosis dan tidak menentukan jenis atau derajat buta
          warna. Tampilan dan kalibrasi layar dapat memengaruhi hasil.
        </p>
        <p className="text-xs text-text-muted">
          Siapkan: kecerahan layar maksimal, matikan filter cahaya biru / mode malam / mode gelap,
          ruangan terang, dan gunakan kedua mata (pakai kacamata bila biasa dipakai).
        </p>
      </FrostedGlassCard>

      {!started ? (
        <button
          type="button"
          onClick={startTest}
          className="px-5 py-3 rounded-2xl bg-sky-600 text-white font-semibold text-sm hover:bg-sky-700 transition"
        >
          Mulai Skrining Warna
        </button>
      ) : score == null ? (
        <FrostedGlassCard className="p-5 space-y-4">
          <div className="text-center space-y-1">
            <h2 className="text-base font-bold text-navy-800">
              Plat {answers.length + 1} dari {plates.length}
            </h2>
            <p className="text-xs text-text-muted">Angka berapa yang terlihat pada lingkaran titik?</p>
          </div>

          {plates[answers.length] ? <PlateCanvas plate={plates[answers.length]!} /> : null}

          <div className="flex flex-wrap justify-center gap-2">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => answerPlate(d)}
                className="w-11 h-11 rounded-xl border border-slate-200 bg-white/80 text-sm font-semibold text-navy-800 hover:border-sky-500 transition"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => answerPlate(null)}
              className="px-3.5 h-11 rounded-xl border border-slate-200 bg-white/80 text-xs font-semibold text-text-muted hover:border-sky-500 transition"
            >
              Tidak terlihat
            </button>
          </div>
        </FrostedGlassCard>
      ) : (
        <FrostedGlassCard className="p-5 space-y-3">
          <h2 className="text-base font-bold text-navy-800">Hasil Indikatif Skrining Warna</h2>
          <p className="text-sm text-navy-800 leading-relaxed">{outcomeText(score)}</p>
          <p className="text-xs text-text-muted">
            {!score.controlPassed
              ? 'Tidak disimpan.'
              : saving
                ? 'Menyimpan hasil...'
                : saveError ?? 'Tersimpan ke riwayat pengukuran akun.'}
          </p>
          <button
            type="button"
            onClick={startTest}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-navy-800 hover:bg-slate-50"
          >
            Ulangi Skrining
          </button>
        </FrostedGlassCard>
      )}

      <FrostedGlassCard className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy-800">Riwayat Skrining Warna</h2>
          <button
            type="button"
            onClick={loadHistory}
            className="text-xs font-semibold text-sky-700 hover:underline"
          >
            Muat riwayat
          </button>
        </div>
        {historyError ? <p className="text-xs text-rose-600">{historyError}</p> : null}
        {history == null ? (
          <p className="text-xs text-text-muted">Klik &ldquo;Muat riwayat&rdquo; untuk melihat hasil tersimpan.</p>
        ) : history.length === 0 ? (
          <p className="text-xs text-text-muted">Belum ada riwayat skrining warna.</p>
        ) : (
          <ul className="divide-y divide-slate-200/70">
            {history.slice(0, 5).map((item) => (
              <li key={item.id} className="py-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-navy-800">
                    {item.result.screen_outcome === 'possible_indication'
                      ? 'Kemungkinan gangguan persepsi warna (indikatif)'
                      : 'Tidak ada indikasi pada skrining (indikatif)'}
                  </p>
                  <p className="text-xs text-text-muted">{item.measured_at.slice(0, 16).replace('T', ' ')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteHistoryItem(item.id)}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        )}
      </FrostedGlassCard>
    </div>
  );
}
