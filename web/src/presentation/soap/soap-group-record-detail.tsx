'use client';

import { useEffect, useState } from 'react';
import { loadSoapHistoryRecord } from '@/composition/soap';
import type { SoapRecord } from '@/domain/entities/soap';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { SoapRecordContent } from './soap-screen-sections';

export interface SoapGroupRecordDetailProps {
  recordId: string;
  onExport: (recordId: string) => void;
  isExporting: boolean;
  /** Dipanggil setelah catatan diedit agar tab Terbaru ikut dimuat ulang. */
  onChanged: () => void;
}

/** Dokumen SOAP lengkap satu catatan, dimuat saat baris grup dibuka. */
export function SoapGroupRecordDetail({ recordId, onExport, isExporting, onChanged }: SoapGroupRecordDetailProps) {
  const [record, setRecord] = useState<SoapRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadSoapHistoryRecord(recordId)
      .then((raw) => { if (active) setRecord(parseSoapPreviewResponse(raw)); })
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : 'Dokumen SOAP ini belum dapat dibuka.'); });
    return () => { active = false; };
  }, [recordId]);

  if (error) return <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{error}</p>;
  if (!record) return <LoadingSkeleton variant="page" label="Membuka catatan" />;
  return (
    <SoapRecordContent
      record={record}
      onExport={() => onExport(recordId)}
      isExporting={isExporting}
      onRecordUpdated={(updated) => { setRecord(updated); onChanged(); }}
    />
  );
}
