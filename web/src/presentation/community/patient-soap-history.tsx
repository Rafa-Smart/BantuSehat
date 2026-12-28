'use client';

import { useEffect, useState } from 'react';
import { getPatientSoapHistory, saveSessionSoap } from '@/composition/soap';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';
import type { SoapRecord } from '@/domain/entities/soap';
import { formatCommunityDateTime } from '@/domain/community/community-format';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { SoapSectionsView } from '../soap/shared-soap-sections';
import { SoapSaveButton } from './soap-save-button';

interface Entry { record: SoapRecord; sentAt: string | null; saved: boolean; appointmentId: string }

/** Dokter: seluruh SOAP yang pasien ini pernah kirim ke dokter, bisa dibuka satu per satu dan disimpan. */
export function PatientSoapHistory({ appointmentId }: { appointmentId: string }) {
  const [items, setItems] = useState<Entry[] | null>(null);
  const [error, setError] = useState('');
  const [justSaved, setJustSaved] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    getPatientSoapHistory(appointmentId)
      .then(({ records }) => {
        if (!active) return;
        setItems(records.map((raw) => ({
          record: parseSoapPreviewResponse(raw),
          sentAt: typeof raw.sent_at === 'string' ? raw.sent_at : null,
          saved: raw.saved === true,
          appointmentId: typeof raw.appointment_id === 'string' ? raw.appointment_id : '',
        })));
      })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Riwayat SOAP pasien gagal dimuat.'); });
    return () => { active = false; };
  }, [appointmentId]);

  if (error) return <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>;
  if (!items) return <LoadingSkeleton variant="cards" label="Memuat riwayat SOAP pasien" />;
  if (items.length === 0) return <p className="rounded-xl bg-slate-50 p-4 text-sm text-text-muted">Pasien ini belum pernah mengirim SOAP kepada Anda.</p>;
  return (
    <div className="space-y-3">
      <p className="text-xs text-text-muted">{items.length} SOAP yang pernah dikirim pasien ini kepada Anda. Ketuk untuk membuka.</p>
      {items.map(({ record, sentAt, saved, appointmentId: fromAppointment }) => (
        <details key={record.recordId} className="group rounded-2xl border border-sky-100 bg-white">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-3 sm:p-4">
            <span className="min-w-0">
              <span className="block text-sm font-bold text-navy-900">{record.recordNumber}</span>
              <span className="mt-0.5 block text-xs text-text-muted">
                {record.subjective?.chiefComplaint || 'Tanpa keluhan utama'}
                {sentAt ? ` · dikirim ${formatCommunityDateTime(sentAt)}` : ''}
                {fromAppointment === appointmentId ? ' · konsultasi ini' : ''}
              </span>
            </span>
            <span aria-hidden="true" className="mt-1 text-xs text-text-muted transition-transform group-open:rotate-180">▾</span>
          </summary>
          <div className="space-y-3 border-t border-sky-100 p-3 sm:p-4">
            <div className="flex justify-end">
              <SoapSaveButton
                saved={saved}
                savedAt={justSaved[record.recordId]}
                onSave={async () => {
                  await saveSessionSoap(fromAppointment || appointmentId, record.recordId);
                  setJustSaved((prev) => ({ ...prev, [record.recordId]: new Date().toISOString() }));
                }}
              />
            </div>
            <SoapSectionsView record={record} />
          </div>
        </details>
      ))}
    </div>
  );
}
