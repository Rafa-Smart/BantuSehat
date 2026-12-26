'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { useState } from 'react';
import { createUuidV4, saveMeasurementRecord } from '@/composition/measurements';
import { evaluateAnthropometry, type BiologicalSex } from '@/domain/services/anthropometry';
import { checkNumber } from '@/domain/services/number-input';
import { NumberField } from './number-field';
import { WorkspacePanel } from '../workspace/workspace-panel';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import { AnthropometryHistory } from './health-log-history';
import { useMeasurementLogHistory } from './use-measurement-log-history';

export function AnthropometryScreen() {
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [waist, setWaist] = useState('');
  const [sex, setSex] = useState<BiologicalSex>('male');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const { history, loadHistory } = useMeasurementLogHistory('anthropometry');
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
      await loadHistory();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Gagal menyimpan data antropometri.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const wC = checkNumber(weight, { label: 'Berat badan', unit: 'kg', min: 20, max: 350 });
    const hC = checkNumber(height, { label: 'Tinggi badan', unit: 'cm', min: 100, max: 250 });
    if ('error' in wC) return setSaveError(wC.error);
    if ('error' in hC) return setSaveError(hC.error);
    const w = wC.value;
    const h = hC.value;
    let waistCm: number | undefined;
    if (waist.trim()) {
      const waC = checkNumber(waist, { label: 'Lingkar perut', unit: 'cm', min: 30, max: 250 });
      if ('error' in waC) return setSaveError(waC.error);
      waistCm = waC.value;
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
    <ClinicalDetailPage
      evidenceTopic="anthropometry"
      title="Berat, Tinggi &amp; Lingkar Perut (Antropometri)"
      description="Batas menurut pedoman Asia-Pasifik WHO WPRO (≥23 berlebih, ≥25 obesitas) dan Kemenkes untuk lingkar perut (Laki-laki ≥90 cm / Perempuan ≥80 cm)."
      backLabel="Kembali"
    >

      <WorkspacePanel className="p-4 sm:p-6">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <NumberField label="Berat Badan" unit="kg" value={weight} onChange={setWeight} placeholder="65" />
          <NumberField label="Tinggi Badan" unit="cm" value={height} onChange={setHeight} placeholder="168" />
          <NumberField label="Lingkar Perut" unit="cm" value={waist} onChange={setWaist} placeholder="85" optional />
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">Jenis Kelamin (untuk batas lingkar perut)</span>
            <select value={sex} onChange={(e) => setSex(e.target.value as BiologicalSex)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
              <option value="male">Laki-laki (≥90 cm)</option>
              <option value="female">Perempuan (≥80 cm)</option>
            </select>
          </label>
          {saveError && !submitted ? <p role="alert" className="text-sm font-medium text-rose-700 sm:col-span-2">{saveError}</p> : null}
          <div className="sm:col-span-2">
            <button type="submit" disabled={saving} className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50">
              {saving ? <><BusySkeleton /> Menyimpan...</> : 'Hitung & Simpan'}
            </button>
          </div>
        </form>
      </WorkspacePanel>

      {submitted && res ? (
        <ScreeningResultCard
          title={res.categoryLabel}
          status={res.status}
          reliability="high"
          metrics={[
            { label: 'IMT', value: `${res.bmi} kg/m²` },
            { label: 'Lemak Perut Berlebih', value: res.centralObesity === null ? 'Belum diisi' : res.centralObesity ? 'Ya' : 'Tidak' },
          ]}
          interpretation={res.summary}
          whenToSeeDoctor="Bila IMT ≥25 atau ada lemak perut berlebih, pertimbangkan cek tekanan darah, gula darah, dan kolesterol (profil lipid) di Posbindu/Puskesmas."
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
      <AnthropometryHistory records={history} />
    </ClinicalDetailPage>
  );
}
