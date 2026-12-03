'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  createUuidV4,
  listMeasurementRecords,
  saveMeasurementRecord,
  type MeasurementRecordDto,
} from '@/data/measurements/measurement-client';
import { classifyGlucose, type GlucoseContext } from '@/domain/services/glucose-log';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import { SimpleTrendChart } from './trend-chart';

const CTX_LABEL: Record<GlucoseContext, string> = {
  fasting: 'Gula Darah Puasa (GDP)',
  random: 'Gula Darah Sewaktu (GDS)',
  post_meal_2h: '2 Jam Pascamakan',
  hba1c: 'HbA1c (%)',
};

export function GlucoseLogScreen() {
  const [context, setContext] = useState<GlucoseContext>('fasting');
  const [valueStr, setValueStr] = useState('95');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{ ctx: GlucoseContext; val: number } | null>(null);
  const [history, setHistory] = useState<MeasurementRecordDto[]>([]);

  const loadHistory = async () => {
    try {
      setHistory(await listMeasurementRecords('glucose_log', 14));
    } catch {
      // Unauthenticated users still get local evaluation.
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const persist = async (id: string, ctx: GlucoseContext, val: number) => {
    setSaving(true);
    setSaveError(null);
    try {
      await saveMeasurementRecord({
        id,
        instrument_id: 'glucose_log',
        source_type: 'manual',
        measured_at: new Date().toISOString(),
        protocol_version: 'perkeni-1',
        algorithm_version: 'perkeni-ada-1',
        quality_status: 'manual',
        result: ctx === 'hba1c' ? { context: ctx, hba1c_pct: val } : { context: ctx, glucose_mg_dl: val },
      });
      await loadHistory();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Gagal menyimpan log gula darah.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number.parseFloat(valueStr);
    if (!Number.isFinite(val)) {
      setSaveError('Masukkan angka yang valid.');
      return;
    }
    if (context === 'hba1c' ? val < 3.5 || val > 20 : val < 20 || val > 800) {
      setSaveError(context === 'hba1c' ? 'HbA1c harus 3,5–20%.' : 'Gula darah harus 20–800 mg/dL.');
      return;
    }
    const id = createUuidV4();
    setMeasurementId(id);
    setSubmitted({ ctx: context, val });
    await persist(id, context, val);
  };

  const cls = submitted ? classifyGlucose(submitted.ctx, submitted.val) : null;
  const trendValues = history
    .map((r) => Number(r.result?.glucose_mg_dl ?? 0))
    .filter((v) => v > 0)
    .reverse();

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Log Gula Darah & HbA1c</h1>
          <p className="text-sm text-text-muted">
            Klasifikasi menurut konsensus PERKENI 2021 & ADA. Bukan pengganti diagnosis laboratorium.
          </p>
        </div>
        <Link href="/app/deteksi-dini" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy-800">
          Kembali
        </Link>
      </div>

      <FrostedGlassCard className="p-6">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">Konteks Pengukuran</span>
            <select value={context} onChange={(e) => setContext(e.target.value as GlucoseContext)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
              {(Object.keys(CTX_LABEL) as GlucoseContext[]).map((k) => (
                <option key={k} value={k}>{CTX_LABEL[k]}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">{context === 'hba1c' ? 'Nilai (%)' : 'Nilai (mg/dL)'}</span>
            <input type="number" step="0.1" value={valueStr} onChange={(e) => setValueStr(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" required />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={saving} className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50">
              {saving ? 'Menyimpan...' : 'Catat & Evaluasi'}
            </button>
          </div>
        </form>
      </FrostedGlassCard>

      {submitted && cls ? (
        <ScreeningResultCard
          title={cls.label}
          status={cls.status}
          reliability="high"
          metrics={[
            { label: CTX_LABEL[submitted.ctx], value: `${submitted.val} ${submitted.ctx === 'hba1c' ? '%' : 'mg/dL'}` },
            { label: 'Kategori', value: cls.band },
          ]}
          chart={<SimpleTrendChart values={trendValues} unit="mg/dL" label="Gula Darah" />}
          interpretation={cls.summary}
          whenToSeeDoctor={
            cls.isHypoglycemia
              ? 'Segera tangani hipoglikemia; ke IGD jika gejala berat atau kesadaran menurun.'
              : 'Konsultasikan ke dokter bila melewati ambang prediabetes/diabetes atau ada gejala poliuria/polidipsia.'
          }
          shareableSummary={`Log Gula (${CTX_LABEL[submitted.ctx]}): ${submitted.val} (${cls.label})`}
          chatHandoff={{
            instrumentTab: 'glucose_log',
            instrumentLabel: 'Log Gula Darah',
            summary: `${CTX_LABEL[submitted.ctx]} ${submitted.val}: ${cls.label}.`,
            measurementId,
          }}
          saving={saving}
          saveError={saveError}
          onRetrySave={measurementId && submitted ? () => void persist(measurementId, submitted.ctx, submitted.val) : undefined}
          onRetake={() => { setSubmitted(null); setSaveError(null); }}
        />
      ) : null}
    </main>
  );
}
