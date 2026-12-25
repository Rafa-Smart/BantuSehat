'use client';

import { useRouter } from 'next/navigation';
import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';
import {
  clearPendingSoapToken,
  readPendingSoapToken,
  readSoapShare,
  saveSoapShare,
  writePendingSoapToken,
} from '@/composition/soap';
import { formatSoapDateIndonesian, type SoapRecord } from '@/domain/entities/soap';
import { WorkspacePublicFrame } from '../workspace/workspace-public-frame';
import { WorkspacePageHeader } from '../workspace/workspace-page-header';
import { soapLine, soapList, SoapSectionsView } from './shared-soap-sections';
import { SharedSoapBundleView } from './shared-soap-bundle-view';

type ShareLink = { kind: 'pending' } | { kind: 'single' } | { kind: 'bundle'; token: string };

const subscribeNever = () => () => {};
const readLocationHash = () => window.location.hash;
const readServerHash = (): string | null => null;

function parseShareLink(hash: string | null): ShareLink {
  if (hash === null) return { kind: 'pending' };
  const bundle = new URLSearchParams(hash.slice(1)).get('bundle');
  return bundle ? { kind: 'bundle', token: bundle } : { kind: 'single' };
}

/** Memilih tampilan sesuai fragmen tautan: #token= (satu catatan) atau #bundle= (beberapa catatan). */
export function SharedSoapScreen() {
  // Fragmen dibaca sekali di klien; saat SSR/hidrasi tampil 'pending' seperti sebelumnya.
  const hash = useSyncExternalStore(subscribeNever, readLocationHash, readServerHash);
  const link = parseShareLink(hash);

  if (link.kind === 'pending') return <LoadingSkeleton variant="page" label="Memuat SOAP" />;
  if (link.kind === 'bundle') return <SharedSoapBundleView token={link.token} />;
  return <SingleSharedSoapScreen />;
}

function SingleSharedSoapScreen() {
  const router = useRouter();
  const [record, setRecord] = useState<SoapRecord | null>(null);
  const [rawSoap, setRawSoap] = useState<Record<string, unknown> | null>(null);
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showRawSoap, setShowRawSoap] = useState(false);

  useEffect(() => {
    const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('token') || '';
    const value = fromHash || readPendingSoapToken();
    if (!value) { queueMicrotask(() => setError('Tautan SOAP tidak lengkap. Minta pasien membagikan QR kembali.')); return; }
    queueMicrotask(() => setToken(value));
    readSoapShare(value)
      .then((raw) => { setRawSoap(raw as Record<string, unknown>); setRecord(parseSoapPreviewResponse(raw)); })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'SOAP tidak tersedia.'));
  }, []);

  async function save() {
    setBusy(true); setError('');
    try {
      await saveSoapShare(token);
      clearPendingSoapToken();
      setMessage('Salinan SOAP dan profil medis terbaru tersimpan di riwayat dokter.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menyimpan SOAP. Masuk sebagai dokter lalu coba lagi.');
    } finally { setBusy(false); }
  }

  function register() {
    writePendingSoapToken(token);
    router.push('/masuk?peran=dokter&mode=register&redirect=%2Fapp%2Fdokter%3Fonboarding%3D1');
  }

  const latest = record?.latestMedicalProfile;
  const opts = record?.shareOptions;

  return (
    <div className="min-h-dvh bg-canvas-bg text-text-main">
      <WorkspacePublicFrame>
        <WorkspacePageHeader
          title="SOAP &amp; Profil Medis Pasien"
          eyebrow="Dokumen yang dibagikan pasien"
          description="Tautan ini dapat dilihat siapa pun yang memilikinya sampai pasien mencabut akses."
        />
        <div className="mx-auto w-full max-w-5xl space-y-4">
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-800">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-800">{message}</p>}
          {!record && !error && <LoadingSkeleton variant="page" label="Memuat SOAP" />}
          {record && (
            <>
              {latest && (
                <section className="rounded-2xl border border-teal-200 bg-teal-50/60 p-5 space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-xl font-bold text-teal-950">Profil medis terbaru</h2>
                    <span className="text-xs text-slate-600">Diperbarui: {latest.updatedAt ? formatSoapDateIndonesian(latest.updatedAt) : 'Belum diisi'}</span>
                  </div>
                  {soapLine('Nama', latest.fullName)}
                  {soapLine('Usia', latest.ageYears)}
                  {soapLine('Jenis kelamin', latest.gender === 'male' ? 'Laki-laki' : latest.gender === 'female' ? 'Perempuan' : null)}
                  {soapLine('Alergi', soapList(latest.allergies))}
                  {soapLine('Penyakit/kondisi kronis', soapList(latest.chronicConditions))}
                  {soapLine('Obat rutin', soapList(latest.regularMedications))}
                  {opts?.include_address && soapLine('Alamat', latest.address)}
                  {opts?.include_phone && soapLine('Nomor telepon', latest.phone)}
                  {opts?.include_emergency_contact && soapLine('Kontak darurat', latest.emergencyContact)}
                  {opts?.include_nik && soapLine('NIK penuh', latest.nik)}
                </section>
              )}
              <SoapSectionsView record={record} />
              <p className="text-sm text-slate-600">{record.legalDisclaimer}</p>
              {rawSoap && (
                <details className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" onToggle={(event) => setShowRawSoap(event.currentTarget.open)}>
                  <summary className="cursor-pointer font-bold">Lihat seluruh data SOAP dan hasil analisis</summary>
                  {showRawSoap && (
                    <pre className="mt-3 max-h-[60dvh] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-xs">
                      {JSON.stringify({ subjective: rawSoap.subjective, objective: rawSoap.objective, assessment: rawSoap.assessment, plan: rawSoap.plan }, null, 2)}
                    </pre>
                  )}
                </details>
              )}
              <section className="rounded-2xl bg-teal-50 p-5 space-y-3">
                <h2 className="font-bold">Simpan ke riwayat dokter</h2>
                <p className="text-sm">Salinan saat disimpan tetap ada setelah pasien mencabut QR, namun akan terhapus otomatis jika pasien menghapus akunnya di BantuSehat.</p>
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => void save()} disabled={busy} className="rounded-xl bg-teal-700 px-4 py-2 text-white disabled:opacity-50">{busy ? <><BusySkeleton /> Menyimpan…</> : 'Simpan ke riwayat'}</button>
                  <button type="button" onClick={register} className="rounded-xl border border-teal-700 px-4 py-2 text-teal-900">Daftar sebagai dokter</button>
                  <Link href="/masuk?redirect=%2Fsoap%2Fshare" onClick={() => writePendingSoapToken(token)} className="rounded-xl px-4 py-2 text-teal-900 underline">Sudah punya akun? Masuk</Link>
                </div>
              </section>
            </>
          )}
        </div>
      </WorkspacePublicFrame>
    </div>
  );
}
