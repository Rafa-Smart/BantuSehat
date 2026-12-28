'use client';

import { useEffect, useState } from 'react';
import { getConsultationSoapHistory } from '@/composition/soap';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';
import type { SoapRecord } from '@/domain/entities/soap';
import { formatCommunityDateTime } from '@/domain/community/community-format';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { SoapSectionsView } from '../soap/shared-soap-sections';

interface SentSoap { record: SoapRecord; sentAt: string | null }

interface ConsultationSoapListProps {
  appointmentId: string;
  /** Teks saat belum ada SOAP yang dikirim. */
  emptyText: string;
  /** Muat ulang otomatis tiap N ms (dokter membaca SOAP baru pasien tanpa menyegarkan halaman). */
  pollMs?: number;
  /** Naikkan nilainya untuk memuat ulang setelah pasien mengirim atau menarik SOAP. */
  refreshKey?: number;
  /** Bila diisi, tiap SOAP punya tombol tarik (tampilan pasien). */
  onRemove?: (recordId: string) => void;
}

/** SOAP yang dikirim pasien di satu konsultasi, tampil dengan format yang sama seperti halaman Catatan SOAP. */
export function ConsultationSoapList({ appointmentId, emptyText, pollMs, refreshKey = 0, onRemove }: ConsultationSoapListProps) {
  const [items, setItems] = useState<SentSoap[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = () => getConsultationSoapHistory(appointmentId)
      .then(({ records }) => {
        if (!active) return;
        setError('');
        setItems(records.map((raw) => ({
          record: parseSoapPreviewResponse(raw),
          sentAt: typeof raw.sent_at === 'string' ? raw.sent_at : null,
        })));
      })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'SOAP konsultasi gagal dimuat.'); });
    void load();
    const timer = pollMs ? window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, pollMs) : undefined;
    return () => { active = false; window.clearInterval(timer); };
  }, [appointmentId, pollMs, refreshKey]);

  if (error && !items) return <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>;
  if (!items) return <LoadingSkeleton variant="cards" label="Memuat SOAP konsultasi" />;
  if (items.length === 0) return <p className="rounded-xl bg-slate-50 p-4 text-sm text-text-muted">{emptyText}</p>;
  return (
    <div className="space-y-8">
      {items.map(({ record, sentAt }) => (
        <section key={record.recordId} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-navy-900">
              {record.recordNumber}
              {sentAt && <span className="ml-2 font-medium text-text-muted">dikirim {formatCommunityDateTime(sentAt)}</span>}
            </p>
            {onRemove && (
              <button type="button" onClick={() => onRemove(record.recordId)} className="min-h-9 cursor-pointer rounded-lg border border-rose-200 px-3 text-xs font-bold text-rose-700 hover:bg-rose-50">Tarik SOAP ini</button>
            )}
          </div>
          <SoapSectionsView record={record} />
        </section>
      ))}
    </div>
  );
}
