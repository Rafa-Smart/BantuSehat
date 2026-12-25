'use client';

import { useEffect, useState } from 'react';
import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { readSoapShareBundle, saveSoapShareBundle } from '@/composition/soap';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';
import { formatSoapDateIndonesian, type SoapRecord } from '@/domain/entities/soap';
import { WorkspacePublicFrame } from '../workspace/workspace-public-frame';
import { WorkspacePageHeader } from '../workspace/workspace-page-header';
import { SoapSectionsView } from './shared-soap-sections';

/** Penampil tautan berisi beberapa catatan SOAP yang dipilih pasien. */
export function SharedSoapBundleView({ token }: { token: string }) {
  const [records, setRecords] = useState<SoapRecord[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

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

  async function saveAll() {
    setBusy(true);
    setError('');
    try {
      const result = await saveSoapShareBundle(token);
      setMessage(`${result.saved} catatan tersimpan di riwayat dokter.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menyimpan. Masuk sebagai dokter lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-canvas-bg text-text-main">
      <WorkspacePublicFrame>
        <WorkspacePageHeader
          title="Catatan SOAP yang dibagikan"
          eyebrow="Dokumen yang dibagikan pasien"
          description="Tautan ini memuat beberapa catatan yang dipilih pasien."
        />
        <div className="mx-auto w-full max-w-5xl space-y-6">
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-800">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-800">{message}</p>}
          {records.length === 0 && !error && <LoadingSkeleton variant="page" label="Memuat catatan" />}
          {records.map((record) => (
            <section key={record.recordId} className="space-y-3">
              <h2 className="text-lg font-bold">
                {record.recordNumber} • {formatSoapDateIndonesian(record.createdAt)}
              </h2>
              <SoapSectionsView record={record} />
            </section>
          ))}
          {records.length > 0 && (
            <section className="rounded-2xl bg-teal-50 p-5 space-y-3">
              <h2 className="font-bold">Simpan semua ke riwayat dokter</h2>
              <p className="text-sm">
                Salinan saat disimpan tetap ada setelah pasien mencabut QR, namun akan terhapus otomatis jika pasien menghapus akunnya di BantuSehat.
                Penyimpanan hanya bisa dilakukan oleh akun dokter.
              </p>
              <button
                type="button"
                onClick={() => void saveAll()}
                disabled={busy}
                className="rounded-xl bg-teal-700 px-4 py-2 text-white disabled:opacity-50"
              >
                {busy ? <><BusySkeleton /> Menyimpan…</> : `Simpan ${records.length} catatan`}
              </button>
            </section>
          )}
        </div>
      </WorkspacePublicFrame>
    </div>
  );
}
