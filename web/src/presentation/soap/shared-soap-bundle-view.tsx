'use client';

import { useEffect, useState } from 'react';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { readSoapShareBundle } from '@/composition/soap';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';
import { formatSoapDateIndonesian, type SoapRecord } from '@/domain/entities/soap';
import { WorkspacePublicFrame } from '../workspace/workspace-public-frame';
import { SharedSoapHeader } from './shared-soap-header';
import { SoapSectionsView } from './shared-soap-sections';

/** Penampil tautan berisi beberapa catatan SOAP yang dipilih pasien. */
export function SharedSoapBundleView({ token }: { token: string }) {
  const [records, setRecords] = useState<SoapRecord[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    readSoapShareBundle(token)
      .then((bundle) => {
        if (active) setRecords(bundle.records.map((raw) => parseSoapPreviewResponse(raw)));
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Catatan tidak tersedia.');
      });
    return () => { active = false; };
  }, [token]);

  return (
    <div className="min-h-dvh bg-canvas-bg text-text-main">
      <WorkspacePublicFrame>
        <SharedSoapHeader
          title="Catatan SOAP yang dibagikan"
          eyebrow="Dokumen yang dibagikan pasien"
          description="Tautan ini memuat beberapa catatan yang dipilih pasien."
          chips={records.length > 0 ? [`${records.length} catatan`] : []}
        />
        <div className="mx-auto w-full max-w-5xl space-y-6">
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-800">{error}</p>}
          {records.length === 0 && !error && <LoadingSkeleton variant="page" label="Memuat catatan" />}
          {records.map((record) => (
            <section key={record.recordId} className="space-y-3">
              <h2 className="text-lg font-bold">
                {record.recordNumber} • {formatSoapDateIndonesian(record.createdAt)}
              </h2>
              <SoapSectionsView record={record} />
            </section>
          ))}
        </div>
      </WorkspacePublicFrame>
    </div>
  );
}
