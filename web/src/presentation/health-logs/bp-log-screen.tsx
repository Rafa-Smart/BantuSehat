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
import { checkNumber } from '@/domain/services/number-input';
import { NumberField } from './number-field';
import { WorkspacePanel } from '../workspace/workspace-panel';
import { BpHistory } from './health-log-history';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import { SimpleTrendChart } from './trend-chart';
import { useMeasurementLogHistory } from './use-measurement-log-history';

export function BpLogScreen() {
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [pulse, setPulse] = useState('');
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
    const sysC = checkNumber(systolic, { label: 'Angka atas (sistolik)', unit: 'mmHg', min: 50, max: 300 });
    const diaC = checkNumber(diastolic, { label: 'Angka bawah (diastolik)', unit: 'mmHg', min: 30, max: 200 });
    if ('error' in sysC) return setSaveError(sysC.error);
    if ('error' in diaC) return setSaveError(diaC.error);
    const sys = Math.round(sysC.value);
    const dia = Math.round(diaC.value);
    if (dia >= sys) return setSaveError('Angka bawah harus lebih kecil dari angka atas.');
    let pul: number | undefined;
    if (pulse.trim()) {
      const pulC = checkNumber(pulse, { label: 'Nadi', unit: 'kali/menit', min: 30, max: 220 });
      if ('error' in pulC) return setSaveError(pulC.error);
      pul = Math.round(pulC.value);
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
      title="Catatan Tekanan Darah di Rumah"
      description="Catat tensi pagi dan malam setelah istirahat 5 menit (batas di rumah ≥135/85 mmHg, kondisi darurat ≥180/120)."
      backLabel="Kembali"
    >

      <WorkspacePanel className="p-4 sm:p-6">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
          <NumberField label="Angka atas (sistolik)" unit="mmHg" value={systolic} onChange={setSystolic} placeholder="120" />
          <NumberField label="Angka bawah (diastolik)" unit="mmHg" value={diastolic} onChange={setDiastolic} placeholder="80" />
          <NumberField label="Nadi" unit="kali/menit" value={pulse} onChange={setPulse} placeholder="72" optional />
          {saveError && !submitted ? <p role="alert" className="text-sm font-medium text-rose-700 sm:col-span-3">{saveError}</p> : null}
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
          shareableSummary={`Catatan Tensi: ${submitted.sys}/${submitted.dia} mmHg (${cls.label})`}
          chatHandoff={{
            instrumentTab: 'blood_pressure_log',
            instrumentLabel: 'Catatan Tekanan Darah',
            summary: `Tekanan darah ${submitted.sys}/${submitted.dia} mmHg (${cls.label}).`,
            measurementId,
          }}
          saving={saving}
          saveError={saveError}
          onRetrySave={measurementId && submitted ? () => void persist(measurementId, submitted.sys, submitted.dia, submitted.pul) : undefined}
          onRetake={() => { setSubmitted(null); setSaveError(null); }}
        />
      ) : null}
      <BpHistory records={history} />
    </ClinicalDetailPage>
  );
}
