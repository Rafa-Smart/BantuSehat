'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createUuidV4, saveMeasurementRecord } from '@/composition/measurements';
import { evaluateAnthropometry, type BiologicalSex } from '@/domain/services/anthropometry';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';

export function AnthropometryScreen() {
  const [weight, setWeight] = useState('65');
  const [height, setHeight] = useState('168');
  const [waist, setWaist] = useState('');
  const [sex, setSex] = useState<BiologicalSex>('male');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    w: number;
    h: number;
    waistCm?: number;
    sex: BiologicalSex;
  } | null>(null);

  const persist = async (id: string, w: number, h: number, waistCm?: number, s: BiologicalSex = 'male') => {
    setSaving(true);
    setSaveError(null);
    const res = evaluateAnthropometry({ weightKg: w, heightCm: h, waistCm, sex: s });
    try {
      await saveMeasurementRecord({
        id,
        instrument_id: 'anthropometry',
        source_type: 'manual',
        measured_at: new Date().toISOString(),
        protocol_version: 'who-wpro-1',
        algorithm_version: 'kemenkes-1',
        quality_status: 'manual',
        result: {
          weight_kg: w,
          height_cm: h,
          bmi: res.bmi,
          sex: s,
          category: res.category,
          ...(waistCm !== undefined ? { waist_cm: waistCm } : {}),
        },
      });
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Gagal menyimpan data antropometri.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number.parseFloat(weight);
    const h = Number.parseFloat(height);
    const waistCm = waist.trim() ? Number.parseFloat(waist) : undefined;
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 20 || w > 350 || h < 100 || h > 250) {
      setSaveError('Berat dewasa harus 20–350 kg dan tinggi 100–250 cm. Ambang IMT ini hanya untuk orang dewasa.');
      return;
    }
    const id = createUuidV4();
    setMeasurementId(id);
    setSubmitted({ w, h, waistCm, sex });
    await persist(id, w, h, waistCm, sex);
  };

  const res = submitted
    ? evaluateAnthropometry({
        weightKg: submitted.w,
        heightCm: submitted.h,
        waistCm: submitted.waistCm,
        sex: submitted.sex,
      })
    : null;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Antropometri Dewasa (IMT & Lingkar Perut)</h1>
          <p className="text-sm text-text-muted">
            Ambang Asia-Pasifik WHO WPRO (≥23 berlebih, ≥25 obesitas) & Kemenkes (lingkar perut ♂≥90 / ♀≥80 cm).
          </p>
        </div>
        <Link href="/app/deteksi-dini" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy-800">
          Kembali
        </Link>
      </div>

      <FrostedGlassCard className="p-6">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">Berat Badan (kg)</span>
            <input type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" required />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">Tinggi Badan (cm)</span>
            <input type="number" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" required />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">Lingkar Perut (cm, opsional)</span>
            <input type="number" step="0.1" value={waist} onChange={(e) => setWaist(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">Jenis Kelamin (untuk ambang LP)</span>
            <select value={sex} onChange={(e) => setSex(e.target.value as BiologicalSex)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
              <option value="male">Laki-laki (≥90 cm)</option>
              <option value="female">Perempuan (≥80 cm)</option>
            </select>
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={saving} className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50">
              {saving ? 'Menyimpan...' : 'Hitung & Simpan'}
            </button>
          </div>
        </form>
      </FrostedGlassCard>

      {submitted && res ? (
        <ScreeningResultCard
          title={res.categoryLabel}
          status={res.status}
          reliability="high"
          metrics={[
            { label: 'IMT', value: `${res.bmi} kg/m²` },
            { label: 'Obesitas Sentral', value: res.centralObesity === null ? 'Belum diisi' : res.centralObesity ? 'Ya' : 'Tidak' },
          ]}
          interpretation={res.summary}
          whenToSeeDoctor="Bila IMT ≥25 atau ada obesitas sentral, pertimbangkan cek tekanan darah, gula darah, dan profil lipid di Posbindu/Puskesmas."
          shareableSummary={res.summary}
          chatHandoff={{
            instrumentTab: 'anthropometry',
            instrumentLabel: 'Antropometri',
            summary: res.summary,
            measurementId,
          }}
          saving={saving}
          saveError={saveError}
          onRetrySave={measurementId && submitted ? () => void persist(measurementId, submitted.w, submitted.h, submitted.waistCm, submitted.sex) : undefined}
          onRetake={() => { setSubmitted(null); setSaveError(null); }}
        />
      ) : null}
    </main>
  );
}
