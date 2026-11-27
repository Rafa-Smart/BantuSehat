'use client';

import { useState } from 'react';
import { CSRF_HEADER } from '@/core/security/csrf';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';

type Eye = 'right' | 'left';

interface AstigmatismRecordItem {
  id: string;
  measured_at: string;
  result: {
    right_uniform?: boolean;
    right_darker_axes?: number[];
    left_uniform?: boolean;
    left_darker_axes?: number[];
    uses_corrective_lens?: boolean;
  };
}

function AstigmaticClockDial({ selectedHours }: { selectedHours: number[] }) {
  const hours = Array.from({ length: 12 }, (_, idx) => idx + 1);
  return (
    <svg
      width="240"
      height="240"
      viewBox="0 0 240 240"
      role="img"
      aria-label="Astigmatic Clock Dial 12 arah"
      className="mx-auto text-navy-800"
    >
      {hours.map((hour) => {
        const angle = ((hour * 30 - 90) * Math.PI) / 180;
        const x1 = 120 + Math.cos(angle) * 18;
        const y1 = 120 + Math.sin(angle) * 18;
        const x2 = 120 + Math.cos(angle) * 96;
        const y2 = 120 + Math.sin(angle) * 96;
        const lx = 120 + Math.cos(angle) * 110;
        const ly = 120 + Math.sin(angle) * 110;
        const isSelected = selectedHours.includes(hour);
        return (
          <g key={hour}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={isSelected ? '#0B6B8A' : 'currentColor'}
              strokeWidth={isSelected ? 3.5 : 2}
              strokeLinecap="round"
            />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11"
              fontWeight={isSelected ? '700' : '500'}
              fill={isSelected ? '#0B6B8A' : '#334E68'}
            >
              {hour}
            </text>
          </g>
        );
      })}
      <circle cx="120" cy="120" r="4" fill="currentColor" />
    </svg>
  );
}

export function AstigmatismScreen() {
  const [usesCorrectiveLens, setUsesCorrectiveLens] = useState(false);
  const [started, setStarted] = useState(false);
  const [eye, setEye] = useState<Eye | 'done'>('right');
  const [rightUniform, setRightUniform] = useState(true);
  const [leftUniform, setLeftUniform] = useState(true);
  const [rightAxes, setRightAxes] = useState<number[]>([]);
  const [leftAxes, setLeftAxes] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const [history, setHistory] = useState<AstigmatismRecordItem[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const currentUniform = eye === 'right' ? rightUniform : leftUniform;
  const currentAxes = eye === 'right' ? rightAxes : leftAxes;

  const startTest = () => {
    setStarted(true);
    setEye('right');
    setRightUniform(true);
    setLeftUniform(true);
    setRightAxes([]);
    setLeftAxes([]);
    setMeasurementId(null);
    setSaveError(null);
  };

  const toggleAxis = (hour: number) => {
    if (eye === 'right') {
      setRightUniform(false);
      setRightAxes((prev) =>
        prev.includes(hour) ? prev.filter((item) => item !== hour) : [...prev, hour].sort((a, b) => a - b),
      );
    } else if (eye === 'left') {
      setLeftUniform(false);
      setLeftAxes((prev) =>
        prev.includes(hour) ? prev.filter((item) => item !== hour) : [...prev, hour].sort((a, b) => a - b),
      );
    }
  };

  const setUniformChoice = (uniform: boolean) => {
    if (eye === 'right') {
      setRightUniform(uniform);
      if (uniform) setRightAxes([]);
    } else if (eye === 'left') {
      setLeftUniform(uniform);
      if (uniform) setLeftAxes([]);
    }
  };

  const saveResult = async () => {
    setSaving(true);
    setSaveError(null);
    const id = measurementId ?? crypto.randomUUID();
    if (!measurementId) setMeasurementId(id);
    try {
      const response = await fetch('/api/healty/measurements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER]: '1',
        },
        body: JSON.stringify({
          id,
          instrument_id: 'astigmatism',
          source_type: 'astigmatic_dial_response',
          measured_at: new Date().toISOString(),
          protocol_version: 'astigmatism-dial-0.1',
          algorithm_version: 'astigmatism-report-0.1',
          quality_status: 'indicative',
          result: {
            right_uniform: rightUniform,
            right_darker_axes: rightUniform ? [] : rightAxes,
            left_uniform: leftUniform,
            left_darker_axes: leftUniform ? [] : leftAxes,
            uses_corrective_lens: usesCorrectiveLens,
          },
          metadata: { platform: 'web', viewing_distance_cm: 45 },
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail ?? 'Gagal menyimpan hasil tes astigmatisme.');
      }
      await loadHistory();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Gagal menyimpan hasil tes.');
    } finally {
      setSaving(false);
    }
  };

  const confirmEyeStep = async () => {
    if (!currentUniform && currentAxes.length === 0) {
      setSaveError('Pilih minimal satu arah jam yang tampak lebih gelap/tegas, atau pilih semua garis seragam.');
      return;
    }
    setSaveError(null);
    if (eye === 'right') {
      setEye('left');
      return;
    }
    setEye('done');
    await saveResult();
  };

  const loadHistory = async () => {
    setHistoryError(null);
    try {
      const response = await fetch('/api/healty/measurements?instrument_id=astigmatism');
      if (!response.ok) throw new Error('Riwayat tes astigmatisme belum dapat dimuat.');
      const data = await response.json();
      setHistory(Array.isArray(data.records) ? data.records : []);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Gagal memuat riwayat.');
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

  const hasDifference = !rightUniform || !leftUniform;

  return (
    <div className="max-w-3xl mx-auto space-y-5 py-4">
      <FrostedGlassCard className="p-5 space-y-3">
        <h1 className="text-xl font-bold text-navy-800">Tes Astigmatisme (Astigmatic Clock Dial)</h1>
        <p className="text-sm text-text-muted leading-relaxed">
          Skrining indikatif untuk melihat apakah sebagian garis radial tampak lebih gelap atau tegas.
          Bukan alat diagnosis, tidak menghitung ukuran silinder atau diopter, dan tidak menggantikan
          pemeriksaan refraksi oleh optometris atau dokter mata.
        </p>
        <label className="flex items-center gap-2.5 text-sm text-navy-800 pt-1">
          <input
            type="checkbox"
            checked={usesCorrectiveLens}
            disabled={started}
            onChange={(e) => setUsesCorrectiveLens(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Menggunakan kacamata / lensa kontak biasa saat tes (jarak pandang ±40–50 cm)</span>
        </label>
      </FrostedGlassCard>

      {!started ? (
        <button
          type="button"
          onClick={startTest}
          className="px-5 py-3 rounded-2xl bg-sky-600 text-white font-semibold text-sm hover:bg-sky-700 transition"
        >
          Mulai Tes Mata Kanan
        </button>
      ) : eye !== 'done' ? (
        <FrostedGlassCard className="p-5 space-y-4">
          <div className="text-center space-y-1">
            <h2 className="text-base font-bold text-navy-800">
              {eye === 'right'
                ? 'Langkah 1/2 · Tutup Mata Kiri (Uji Mata Kanan)'
                : 'Langkah 2/2 · Tutup Mata Kanan (Uji Mata Kiri)'}
            </h2>
            <p className="text-xs text-text-muted">
              Fokus pada titik tengah. Apakah semua garis tampak sama gelap & tegas, atau ada arah jam yang lebih pekat?
            </p>
          </div>

          <AstigmaticClockDial selectedHours={currentAxes} />

          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setUniformChoice(true)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                currentUniform
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-white/80 text-navy-800 border-slate-200'
              }`}
            >
              Semua garis sama tegas
            </button>
            <button
              type="button"
              onClick={() => setUniformChoice(false)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                !currentUniform
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-white/80 text-navy-800 border-slate-200'
              }`}
            >
              Ada garis lebih gelap
            </button>
          </div>

          {!currentUniform && (
            <div className="space-y-2 text-center">
              <p className="text-xs text-text-muted">Pilih posisi jam yang tampak lebih gelap/tegas:</p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((hour) => {
                  const active = currentAxes.includes(hour);
                  return (
                    <button
                      key={hour}
                      type="button"
                      onClick={() => toggleAxis(hour)}
                      className={`w-9 h-9 rounded-xl text-xs font-semibold border transition ${
                        active
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white/80 text-navy-800 border-slate-200'
                      }`}
                    >
                      {hour}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {saveError && <p className="text-xs text-red-600 text-center">{saveError}</p>}

          <button
            type="button"
            onClick={confirmEyeStep}
            disabled={saving}
            className="w-full py-3 rounded-2xl bg-sky-600 text-white font-semibold text-sm hover:bg-sky-700 transition disabled:opacity-50"
          >
            {eye === 'right' ? 'Lanjut ke Mata Kiri' : 'Lihat Hasil Indikatif'}
          </button>
        </FrostedGlassCard>
      ) : (
        <FrostedGlassCard className="p-5 space-y-3">
          <h2 className="text-base font-bold text-navy-800">Hasil Indikatif Astigmatisme</h2>
          <p className="text-sm text-navy-800">
            {hasDifference
              ? 'Persepsi garis berbeda terdeteksi pada salah satu atau kedua mata; pemeriksaan refraksi oleh optometris/dokter mata dianjurkan.'
              : 'Semua garis dilaporkan tampak seragam pada kedua mata (indikatif). Tetap lakukan pemeriksaan mata berkala.'}
          </p>
          <div className="text-xs text-text-muted space-y-1">
            <p>Mata kanan: {rightUniform ? 'Seragam' : `Lebih gelap di jam ${rightAxes.join(', ')}`}</p>
            <p>Mata kiri: {leftUniform ? 'Seragam' : `Lebih gelap di jam ${leftAxes.join(', ')}`}</p>
          </div>
          {saveError ? (
            <p className="text-xs text-red-600">{saveError}</p>
          ) : (
            <p className="text-xs text-text-muted">
              {saving ? 'Menyimpan hasil...' : 'Hasil indikatif tersimpan di riwayat akun.'}
            </p>
          )}
          <button
            type="button"
            onClick={startTest}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-navy-800 hover:bg-slate-50"
          >
            Ulangi Tes
          </button>
        </FrostedGlassCard>
      )}

      <FrostedGlassCard className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-navy-800">Riwayat Tes Astigmatisme</h2>
          <button
            type="button"
            onClick={loadHistory}
            className="text-xs font-semibold text-sky-700 hover:underline"
          >
            Muat Riwayat
          </button>
        </div>
        {historyError && <p className="text-xs text-red-600">{historyError}</p>}
        {history === null ? (
          <p className="text-xs text-text-muted">Klik Muat Riwayat untuk melihat catatan tersimpan.</p>
        ) : history.length === 0 ? (
          <p className="text-xs text-text-muted">Belum ada riwayat tes astigmatisme.</p>
        ) : (
          <ul className="divide-y divide-slate-200/70">
            {history.map((item) => (
              <li key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-navy-800">
                    {item.result.right_uniform && item.result.left_uniform
                      ? 'Seragam pada kedua mata (indikatif)'
                      : 'Persepsi garis berbeda (indikatif)'}
                  </p>
                  <p className="text-xs text-text-muted">
                    {new Date(item.measured_at).toLocaleString('id-ID')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteHistoryItem(item.id)}
                  className="text-xs text-red-600 hover:underline"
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
