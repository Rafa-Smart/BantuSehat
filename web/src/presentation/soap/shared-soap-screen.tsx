'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import { useEffect, useState } from 'react';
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
import { SoapNarrativeTimeline } from './soap-narrative-timeline';

const soapLine = (label: string, value: string | number | null | undefined, emptyLabel = 'Belum diisi') => (
  <p><strong>{label}:</strong> {value == null || value === '' ? emptyLabel : value}</p>
);
const soapList = (items: string[], emptyLabel = 'Belum diisi') => (items.length ? items.join('; ') : emptyLabel);

function SoapSectionsView({ record }: { record: SoapRecord }) {
  return (
    <>
      <section className="rounded-2xl border p-5 space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold">SOAP (Catatan Historis)</h2>
          <span className="text-xs text-slate-600">Dibuat: {formatSoapDateIndonesian(record.createdAt)}</span>
        </div>
        {soapLine('Nomor SOAP', record.recordNumber)}
        {soapLine('Nama saat SOAP dibuat', record.patient.fullName, 'Belum tercatat')}
        {soapLine('NIK tercatat', record.patient.maskedNik, 'Belum tercatat')}
        {soapLine('Usia saat SOAP dibuat', record.patient.ageYears, 'Belum tercatat')}
        {soapLine('Jenis kelamin', record.patient.gender, 'Belum tercatat')}
      </section>
      <SoapNarrativeTimeline record={record} />
      <section className="rounded-2xl border p-5 space-y-1">
        <h2 className="text-xl font-bold">S · Subjektif</h2>
        {soapLine('Keluhan utama', record.subjective.chiefComplaint, 'Belum tercatat')}
        {soapLine('Durasi (hari)', record.subjective.durationDays, 'Belum tercatat')}
        {soapLine('Skala nyeri', record.subjective.painScale, 'Belum tercatat')}
        {soapLine('Anamnesis', record.subjective.consultationSummary, 'Belum tercatat')}
      </section>
      <section className="rounded-2xl border p-5 space-y-1">
        <h2 className="text-xl font-bold">O · Objektif</h2>
        {soapLine('Pemeriksaan fisik', record.objective.summary, 'Belum tercatat')}
        {soapLine('LabScan', soapList(record.objective.labFindings, 'Belum tercatat'))}
        {soapLine('DermaScan', soapList(record.objective.skinFindings, 'Belum tercatat'))}
        {soapLine('WoundScan', soapList(record.objective.woundFindings, 'Belum tercatat'))}
      </section>
      <section className="rounded-2xl border p-5 space-y-1">
        <h2 className="text-xl font-bold">A · Asesmen</h2>
        {soapLine('Dugaan klinis', soapList(record.assessment.primaryDiagnoses, 'Belum tercatat'))}
        {soapLine('Kode ICD-10', soapList(record.assessment.icd10Codes, 'Belum tercatat'))}
        {soapLine('Ringkasan', record.assessment.clinicalImpression, 'Belum tercatat')}
      </section>
      <section className="rounded-2xl border p-5 space-y-1">
        <h2 className="text-xl font-bold">P · Rencana</h2>
        {soapLine('Rujukan', record.plan.referralRecommendation, 'Belum tercatat')}
        {soapLine('Fasilitas', record.plan.nearestReferralFacility, 'Belum tercatat')}
        {soapLine('Terapi', soapList(record.plan.suggestedMedications, 'Belum tercatat'))}
        {soapLine('Perawatan', record.plan.firstAidAction, 'Belum tercatat')}
      </section>
    </>
  );
}

export function SharedSoapScreen() {
  const [record, setRecord] = useState<SoapRecord | null>(null);
  const [rawSoap, setRawSoap] = useState<Record<string, unknown> | null>(null);
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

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
    window.location.assign('/masuk?peran=dokter&mode=register&redirect=%2Fapp%2Fdokter%3Fonboarding%3D1');
  }

  const latest = record?.latestMedicalProfile;
  const opts = record?.shareOptions;

  return (
    <main className="mx-auto max-w-3xl space-y-5 p-5 pb-16 text-slate-900 sm:p-8">
      <header className="rounded-3xl bg-teal-900 p-6 text-white">
        <p className="text-sm">BantuSehat · Dokumen yang dibagikan pasien</p>
        <h1 className="mt-2 text-3xl font-bold">SOAP & Profil Medis Pasien</h1>
        <p className="mt-2 text-sm">Tautan ini dapat dilihat siapa pun yang memilikinya sampai pasien mencabut akses.</p>
      </header>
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
            <details className="rounded-2xl border p-5">
              <summary className="cursor-pointer font-bold">Lihat seluruh data SOAP dan hasil analisis</summary>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify({ subjective: rawSoap.subjective, objective: rawSoap.objective, assessment: rawSoap.assessment, plan: rawSoap.plan }, null, 2)}</pre>
            </details>
          )}
          <section className="rounded-2xl bg-teal-50 p-5 space-y-3">
            <h2 className="font-bold">Simpan ke riwayat dokter</h2>
            <p className="text-sm">Salinan saat disimpan tetap ada setelah pasien mencabut QR, namun akan terhapus otomatis jika pasien menghapus akunnya di HEALTY.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => void save()} disabled={busy} className="rounded-xl bg-teal-700 px-4 py-2 text-white disabled:opacity-50">{busy ? 'Menyimpan…' : 'Simpan ke riwayat'}</button>
              <button type="button" onClick={register} className="rounded-xl border border-teal-700 px-4 py-2 text-teal-900">Daftar sebagai dokter</button>
              <Link href="/masuk?redirect=%2Fsoap%2Fshare" onClick={() => writePendingSoapToken(token)} className="rounded-xl px-4 py-2 text-teal-900 underline">Sudah punya akun? Masuk</Link>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
