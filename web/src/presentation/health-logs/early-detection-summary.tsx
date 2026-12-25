'use client';

import { useEffect, useState } from 'react';
import { ClinicalDetailPage } from '../clinical-detail/clinical-detail-page';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { workspacePrimaryAction } from '../workspace/workspace-page-header';
import { WorkspacePanel } from '../workspace/workspace-panel';
import { SaveToSoapButton } from '../soap/save-to-soap-button';
import { listMeasurementRecords, type MeasurementRecordDto } from '@/composition/measurements';
import { getJourneyTabDisplayName } from '@/domain/entities/clinical-journey';
import { plainSummaryFor } from '@/domain/services/early-detection/measurement-plain-summary';

function MeasurementCard({ row }: { row: MeasurementRecordDto }) {
  const summary = plainSummaryFor(row);
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-navy-800">{row.interpretation?.title ?? getJourneyTabDisplayName(row.instrument_id)}</h3>
        <span className="text-xs text-text-muted">{new Date(row.measured_at).toLocaleString('id-ID')}</span>
      </div>
      <p className="text-base font-semibold text-navy-800">{summary.headline}</p>
      <p className="text-sm text-text-body">{summary.meaning}</p>
      <p className="text-sm text-text-body">
        <span className="font-semibold">Langkah: </span>
        {summary.nextStep}
      </p>
      <div className="pt-1 print:hidden">
        <SaveToSoapButton
          variant="secondary"
          label="Simpan ke Catatan Pemeriksaan (SOAP)"
          sources={{ measurement_record_ids: [row.id] }}
        />
      </div>
    </article>
  );
}

export function EarlyDetectionSummaryScreen() {
  const [records, setRecords] = useState<MeasurementRecordDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listMeasurementRecords(undefined, 50)
      .then((rows) => {
        if (active) setRecords(rows);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <ClinicalDetailPage
      evidenceTopic="overview"
      title="Ringkasan Deteksi Dini &amp; Cetak untuk Dokter"
      description="Catatan pengukuran mandiri Anda dengan penjelasan hasil, siap dicetak atau disimpan sebagai PDF."
      backLabel="Kembali"
      printReport
      actions={
        <button type="button" onClick={() => window.print()} className={workspacePrimaryAction}>
          Cetak / Simpan PDF
        </button>
      }
    >
      <WorkspacePanel className="p-4 sm:p-6 print:border-0 print:p-0">
        <div className="mb-4 border-b border-slate-200 pb-3">
          <h2 className="text-lg font-bold text-navy-800">Laporan Ringkasan Pengukuran Mandiri — BantuSehat</h2>
          <p className="text-xs text-text-muted">
            Catatan mandiri ini perkiraan awal, bukan diagnosis. Mintalah tenaga kesehatan memeriksanya ulang.
          </p>
        </div>

        {loading ? (
          <LoadingSkeleton variant="list" label="Memuat riwayat pengukuran" />
        ) : records.length === 0 ? (
          <p className="text-sm text-text-muted">Belum ada catatan pengukuran tersimpan pada akun ini.</p>
        ) : (
          <div className="grid gap-3">
            {records.map((row) => (
              <MeasurementCard key={row.id} row={row} />
            ))}
          </div>
        )}
      </WorkspacePanel>
    </ClinicalDetailPage>
  );
}
