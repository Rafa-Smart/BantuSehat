'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';

import { useState } from 'react';
import {
  createUuidV4,
  saveMeasurementRecord,
} from '@/composition/measurements';
import {
  classifyBloodPressure,
  summarizeBpSeries,
} from '@/domain/services/blood-pressure-log';
import { WorkspacePanel } from '../workspace/workspace-panel';
import { MeasurementHistoryList } from './measurement-history-list';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import { SimpleTrendChart } from './trend-chart';
import { useMeasurementLogHistory } from './use-measurement-log-history';

export function BpLogScreen() {
  const [systolic, setSystolic] = useState('120');
  const [diastolic, setDiastolic] = useState('80');
  const [pulse, setPulse] = useState('72');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{ sys: number; dia: number; pul?: number } | null>(null);
  const { history, loadHistory } = useMeasurementLogHistory('blood_pressure_log');

  const persist = async (id: string, sys: number, dia: number, pul?: number) => {
    setSaving(true);
    setSaveError(null);
    const cls = classifyBloodPressure(sys, dia);
    try {
      await saveMeasurementRecord({
        id,
        instrument_id: 'blood_pressure_log',
        source_type: 'manual',
        measured_at: new Date().toISOString(),
        protocol_version: 'hbpm-1',
        algorithm_version: 'perhi-esc-1',
        quality_status: 'manual',
        result: {
          systolic_mmhg: sys,
          diastolic_mmhg: dia,
          ...(pul !== undefined ? { pulse_bpm: pul } : {}),
          band: cls.band,
        },
      });
      await loadHistory();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Gagal menyimpan log tekanan darah.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sys = Number.parseInt(systolic, 10);
    const dia = Number.parseInt(diastolic, 10);
    const pul = pulse.trim() ? Number.parseInt(pulse, 10) : undefined;
    if (!Number.isFinite(sys) || !Number.isFinite(dia) || sys < 50 || sys > 300 || dia < 30 || dia > 200 || dia >= sys) {
      setSaveError('Masukkan sistolik (50–300) dan diastolik (30–200) yang valid, dengan diastolik < sistolik.');
      return;
    }
    const id = createUuidV4();
    setMeasurementId(id);
    setSubmitted({ sys, dia, pul });
    await persist(id, sys, dia, pul);
  };

  const cls = submitted ? classifyBloodPressure(submitted.sys, submitted.dia) : null;
  const histReadings = history
    .map((r) => ({
      systolic: Number(r.result?.systolic_mmhg ?? 0),
      diastolic: Number(r.result?.diastolic_mmhg ?? 0),
    }))
    .filter((r) => r.systolic > 0 && r.diastolic > 0);
  const series = summarizeBpSeries(histReadings);
  const sysTrend = histReadings.map((r) => r.systolic).reverse();

  return (
    <ClinicalDetailPage
      evidenceTopic="bloodPressure"
      title="Log Tekanan Darah Rumahan"
      description="Catat tensi pagi dan malam setelah istirahat 5 menit (ambang rumahan ≥135/85 mmHg, krisis ≥180/120)."
      backLabel="Kembali"
    >

      <WorkspacePanel className="p-4 sm:p-6">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">Sistolik (mmHg)</span>
            <input type="number" min={50} max={300} value={systolic} onChange={(e) => setSystolic(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" required />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">Diastolik (mmHg)</span>
            <input type="number" min={30} max={200} value={diastolic} onChange={(e) => setDiastolic(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" required />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-semibold text-navy-800">Nadi (bpm, opsional)</span>
            <input type="number" min={30} max={220} value={pulse} onChange={(e) => setPulse(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
          </label>
          <div className="sm:col-span-3">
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
            { label: 'Tekanan Darah', value: `${submitted.sys}/${submitted.dia} mmHg` },
            { label: 'Rata-rata Riwayat', value: series.avgSystolic ? `${series.avgSystolic}/${series.avgDiastolic} mmHg` : '—' },
            { label: 'Jumlah Catatan', value: `${Math.max(1, series.count)}×` },
          ]}
          chart={<SimpleTrendChart values={sysTrend} unit="mmHg" label="Sistolik" />}
          interpretation={cls.summary}
          whenToSeeDoctor={
            cls.isCrisis
              ? 'Segera ke IGD jika ≥180/120 mmHg bertahan atau disertai nyeri dada, sesak, atau lemah separuh tubuh.'
              : 'Bawa catatan 7 hari ke Puskesmas atau dokter bila rata-rata ≥135/85 mmHg.'
          }
          shareableSummary={`Log TD: ${submitted.sys}/${submitted.dia} mmHg (${cls.label})`}
          chatHandoff={{
            instrumentTab: 'blood_pressure_log',
            instrumentLabel: 'Log Tekanan Darah',
            summary: `Tekanan darah ${submitted.sys}/${submitted.dia} mmHg (${cls.label}).`,
            measurementId,
          }}
          saving={saving}
          saveError={saveError}
          onRetrySave={measurementId && submitted ? () => void persist(measurementId, submitted.sys, submitted.dia, submitted.pul) : undefined}
          onRetake={() => { setSubmitted(null); setSaveError(null); }}
        />
      ) : null}
      <MeasurementHistoryList
        emptyText="Belum ada catatan tekanan darah."
        records={history}
        primary={(r) => `${String(r.result?.systolic_mmhg ?? '-')}/${String(r.result?.diastolic_mmhg ?? '-')} mmHg`}
        secondary={(r) => {
          const s = Number(r.result?.systolic_mmhg);
          const d = Number(r.result?.diastolic_mmhg);
          return Number.isFinite(s) && Number.isFinite(d) && s > 0 && d > 0 ? classifyBloodPressure(s, d).label : '';
        }}
      />
    </ClinicalDetailPage>
  );
}
