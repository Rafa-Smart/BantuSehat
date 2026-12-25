'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { useState } from 'react';
import {
  createUuidV4,
  saveMeasurementRecord,
} from '@/composition/measurements';
import { GLUCOSE_CONTEXT_LABEL, classifyGlucose, type GlucoseContext } from '@/domain/services/glucose-log';
import { WorkspacePanel } from '../workspace/workspace-panel';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import { SimpleTrendChart } from './trend-chart';
import { useMeasurementLogHistory } from './use-measurement-log-history';
import { GlucoseHistory } from './health-log-history';

export function GlucoseLogScreen() {
  const [context, setContext] = useState<GlucoseContext>('fasting');
  const [valueStr, setValueStr] = useState('95');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{ ctx: GlucoseContext; val: number } | null>(null);
  const { history, loadHistory } = useMeasurementLogHistory('glucose_log');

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
    <ClinicalDetailPage
      evidenceTopic="glucose"
      title="Catatan Gula Darah &amp; HbA1c"
      description="Penilaian memakai pedoman PERKENI 2021 &amp; ADA. Ini bukan pengganti pemeriksaan laboratorium."
      backLabel="Kembali"
    >

      <WorkspacePanel className="p-4 sm:p-6">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">Konteks Pengukuran</span>
            <select value={context} onChange={(e) => setContext(e.target.value as GlucoseContext)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2">
              {(Object.keys(GLUCOSE_CONTEXT_LABEL) as GlucoseContext[]).map((k) => (
                <option key={k} value={k}>{GLUCOSE_CONTEXT_LABEL[k]}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">{context === 'hba1c' ? 'Nilai (%)' : 'Nilai (mg/dL)'}</span>
            <input type="number" step="0.1" value={valueStr} onChange={(e) => setValueStr(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" required />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={saving} className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50">
              {saving ? <><BusySkeleton /> Menyimpan...</> : 'Catat & Evaluasi'}
            </button>
          </div>
        </form>
      </WorkspacePanel>

      {submitted && cls ? (
        <ScreeningResultCard
          title={cls.label}
          status={cls.status}
          reliability="high"
          metrics={[
            { label: GLUCOSE_CONTEXT_LABEL[submitted.ctx], value: `${submitted.val} ${submitted.ctx === 'hba1c' ? '%' : 'mg/dL'}` },
          ]}
          chart={<SimpleTrendChart values={trendValues} unit="mg/dL" label="Gula Darah" />}
          interpretation={cls.summary}
          whenToSeeDoctor={
            cls.isHypoglycemia
              ? 'Segera tangani gula darah rendah (hipoglikemia); ke IGD jika gejala berat atau kesadaran menurun.'
              : 'Konsultasikan ke dokter bila melewati batas prediabetes/diabetes atau ada gejala sering haus dan sering buang air kecil (poliuria/polidipsia).'
          }
          shareableSummary={`Catatan Gula Darah (${GLUCOSE_CONTEXT_LABEL[submitted.ctx]}): ${submitted.val} (${cls.label})`}
          chatHandoff={{
            instrumentTab: 'glucose_log',
            instrumentLabel: 'Catatan Gula Darah',
            summary: `${GLUCOSE_CONTEXT_LABEL[submitted.ctx]} ${submitted.val}: ${cls.label}.`,
            measurementId,
          }}
          saving={saving}
          saveError={saveError}
          onRetrySave={measurementId && submitted ? () => void persist(measurementId, submitted.ctx, submitted.val) : undefined}
          onRetake={() => { setSubmitted(null); setSaveError(null); }}
        />
      ) : null}
      <GlucoseHistory records={history} />
    </ClinicalDetailPage>
  );
}
