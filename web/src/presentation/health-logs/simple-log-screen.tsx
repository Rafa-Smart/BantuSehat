'use client';

import { useState } from 'react';
import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { ScreeningResultCard } from '@/presentation/components/screening-flow-shell';
import { createUuidV4, saveMeasurementRecord } from '@/composition/measurements';
import { checkNumber } from '@/domain/services/number-input';
import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';
import { WorkspacePanel } from '../workspace/workspace-panel';
import { MeasurementHistoryList } from './measurement-history-list';
import { NumberField } from './number-field';
import { SimpleTrendChart } from './trend-chart';
import { useMeasurementLogHistory } from './use-measurement-log-history';
import { SIMPLE_LOG_CONFIGS, type SimpleLogInstrument } from './simple-log-configs';

/** Layar catatan satu angka (suhu, SpO2, tidur): input bebas, hasil awam, riwayat, dan grafik. */
export function SimpleLogScreen({ kind }: { kind: SimpleLogInstrument }) {
  const config = SIMPLE_LOG_CONFIGS[kind];
  const [raw, setRaw] = useState('');
  const [extra, setExtra] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [measurementId, setMeasurementId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{ value: number; extra?: number } | null>(null);
  const { history, loadHistory } = useMeasurementLogHistory(config.instrument);

  const persist = async (id: string, value: number, extraValue?: number) => {
    setSaving(true);
    setError(null);
    try {
      await saveMeasurementRecord({
        id,
        instrument_id: config.instrument,
        source_type: 'manual',
        measured_at: new Date().toISOString(),
        protocol_version: config.protocol,
        algorithm_version: 'bantusehat-rule-1',
        quality_status: 'manual',
        result: config.buildResult(value, extraValue),
      });
      await loadHistory();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan catatan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const main = checkNumber(raw, config.field);
    if ('error' in main) return setError(main.error);
    let extraValue: number | undefined;
    if (config.extra && extra.trim()) {
      const ex = checkNumber(extra, config.extra);
      if ('error' in ex) return setError(ex.error);
      extraValue = ex.value;
    }
    const id = createUuidV4();
    setMeasurementId(id);
    setSubmitted({ value: main.value, extra: extraValue });
    await persist(id, main.value, extraValue);
  };

  const cls = submitted ? config.classify(submitted.value) : null;
  const trend = history.map((r) => Number(r.result?.[config.resultKey] ?? 0)).filter((v) => v > 0).reverse();

  return (
    <ClinicalDetailPage evidenceTopic="overview" title={config.title} description={config.description} backLabel="Kembali">
      <WorkspacePanel className="p-4 sm:p-6">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <NumberField label={config.field.label} unit={config.field.unit} value={raw} onChange={setRaw} placeholder={config.field.example} />
          {config.extra ? (
            <NumberField label={config.extra.label} unit={config.extra.unit} value={extra} onChange={setExtra} placeholder={config.extra.example} optional />
          ) : null}
          {error ? <p role="alert" className="text-sm font-medium text-rose-700 sm:col-span-2">{error}</p> : null}
          <div className="sm:col-span-2">
            <button type="submit" disabled={saving} className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50">
              {saving ? <><BusySkeleton /> Menyimpan...</> : 'Catat & Lihat Artinya'}
            </button>
          </div>
        </form>
      </WorkspacePanel>
      {submitted && cls ? (
        <ScreeningResultCard
          title={cls.label}
          status={cls.status}
          reliability="high"
          metrics={[{ label: config.field.label, value: `${submitted.value} ${config.field.unit}` }]}
          chart={<SimpleTrendChart values={trend} unit={config.field.unit} label={config.field.label} />}
          interpretation={cls.summary}
          whenToSeeDoctor={cls.whenToSeeDoctor}
          shareableSummary={`${config.title}: ${submitted.value} ${config.field.unit} (${cls.label})`}
          chatHandoff={{
            instrumentTab: config.instrument,
            instrumentLabel: config.title,
            summary: `${config.field.label} ${submitted.value} ${config.field.unit}: ${cls.label}.`,
            measurementId,
          }}
          saving={saving}
          saveError={error}
          onRetrySave={measurementId ? () => void persist(measurementId, submitted.value, submitted.extra) : undefined}
          onRetake={() => { setSubmitted(null); setError(null); }}
        />
      ) : null}
      <MeasurementHistoryList
        emptyText={`Belum ada ${config.title.toLowerCase()}.`}
        records={history}
        primary={(r) => config.primaryText(r.result)}
        secondary={(r) => {
          const v = Number(r.result?.[config.resultKey]);
          return Number.isFinite(v) ? config.classify(v).label : '';
        }}
      />
    </ClinicalDetailPage>
  );
}
