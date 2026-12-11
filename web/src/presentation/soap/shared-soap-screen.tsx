'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { parseSoapPreviewResponse } from '@/data/soap/soap-mappers';
import { readSoapShare, saveSoapShare } from '@/data/soap/soap-sharing-client';
import { formatSoapDateIndonesian, type SoapRecord } from '@/domain/entities/soap';
import { clearPendingSoapToken, readPendingSoapToken, writePendingSoapToken } from '@/data/soap/pending-soap-share';
import { SoapNarrativeTimeline } from './soap-narrative-timeline';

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
    if (!value) {
      queueMicrotask(() => setError('Tautan SOAP tidak lengkap. Minta pasien membagikan QR kembali.'));
      return;
    }
    queueMicrotask(() => setToken(value));
    readSoapShare(value)
      .then((raw) => {
        setRawSoap(raw as Record<string, unknown>);
        setRecord(parseSoapPreviewResponse(raw));
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'SOAP tidak tersedia.'));
  }, []);

  async function save() {
    setBusy(true);
    setError('');
    try {
      await saveSoapShare(token);
      clearPendingSoapToken();
      setMessage('Salinan SOAP dan profil medis terbaru tersimpan di riwayat dokter.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menyimpan SOAP. Masuk sebagai dokter lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  function register() {
    writePendingSoapToken(token);
    window.location.assign('/masuk?peran=dokter&mode=register&redirect=%2Fapp%2Fdokter%3Fonboarding%3D1');
  }

  const line = (label: string, value: string | number | null | undefined, emptyLabel = 'Belum diisi') => (
    <p><strong>{label}:</strong> {value == null || value === '' ? emptyLabel : value}</p>
  );
  const list = (items: string[], emptyLabel = 'Belum diisi') => (items.length ? items.join('; ') : emptyLabel);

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
                <span className="text-xs text-slate-600">
                  Diperbarui: {latest.updatedAt ? formatSoapDateIndonesian(latest.updatedAt) : 'Belum diisi'}
                </span>
              </div>
              {line('Nama', latest.fullName)}
              {line('Usia', latest.ageYears)}
              {line('Jenis kelamin', latest.gender === 'male' ? 'Laki-laki' : latest.gender === 'female' ? 'Perempuan' : null)}
              {line('Alergi', list(latest.allergies))}
              {line('Penyakit/kondisi kronis', list(latest.chronicConditions))}
              {line('Obat rutin', list(latest.regularMedications))}
              {opts?.include_address && line('Alamat', latest.address)}
              {opts?.include_phone && line('Nomor telepon', latest.phone)}
              {opts?.include_emergency_contact && line('Kontak darurat', latest.emergencyContact)}
              {opts?.include_nik && line('NIK penuh', latest.nik)}
            </section>
          )}

          <section className="rounded-2xl border p-5 space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">SOAP (Catatan Historis)</h2>
              <span className="text-xs text-slate-600">Dibuat: {formatSoapDateIndonesian(record.createdAt)}</span>
            </div>
            {line('Nomor SOAP', record.recordNumber)}
            {line('Nama saat SOAP dibuat', record.patient.fullName, 'Belum tercatat')}
            {line('NIK tercatat', record.patient.maskedNik, 'Belum tercatat')}
            {line('Usia saat SOAP dibuat', record.patient.ageYears, 'Belum tercatat')}
            {line('Jenis kelamin', record.patient.gender, 'Belum tercatat')}
          </section>

          <SoapNarrativeTimeline record={record} />

          <section className="rounded-2xl border p-5 space-y-1">
            <h2 className="text-xl font-bold">S · Subjektif</h2>
            {line('Keluhan utama', record.subjective.chiefComplaint, 'Belum tercatat')}
            {line('Durasi (hari)', record.subjective.durationDays, 'Belum tercatat')}
            {line('Skala nyeri', record.subjective.painScale, 'Belum tercatat')}
            {line('Anamnesis', record.subjective.consultationSummary, 'Belum tercatat')}
          </section>

          <section className="rounded-2xl border p-5 space-y-1">
            <h2 className="text-xl font-bold">O · Objektif</h2>
            {line('Pemeriksaan fisik', record.objective.summary, 'Belum tercatat')}
            {line('LabScan', list(record.objective.labFindings, 'Belum tercatat'))}
            {line('DermaScan', list(record.objective.skinFindings, 'Belum tercatat'))}
            {line('WoundScan', list(record.objective.woundFindings, 'Belum tercatat'))}
          </section>

          <section className="rounded-2xl border p-5 space-y-1">
            <h2 className="text-xl font-bold">A · Asesmen</h2>
            {line('Dugaan klinis', list(record.assessment.primaryDiagnoses, 'Belum tercatat'))}
            {line('Kode ICD-10', list(record.assessment.icd10Codes, 'Belum tercatat'))}
            {line('Ringkasan', record.assessment.clinicalImpression, 'Belum tercatat')}
          </section>

          <section className="rounded-2xl border p-5 space-y-1">
            <h2 className="text-xl font-bold">P · Rencana</h2>
            {line('Rujukan', record.plan.referralRecommendation, 'Belum tercatat')}
            {line('Fasilitas', record.plan.nearestReferralFacility, 'Belum tercatat')}
            {line('Terapi', list(record.plan.suggestedMedications, 'Belum tercatat'))}
            {line('Perawatan', record.plan.firstAidAction, 'Belum tercatat')}
          </section>

          <p className="text-sm text-slate-600">{record.legalDisclaimer}</p>
          {rawSoap && (
            <details className="rounded-2xl border p-5">
              <summary className="cursor-pointer font-bold">Lihat seluruh data SOAP dan hasil analisis</summary>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words text-xs">
                {JSON.stringify(
                  { subjective: rawSoap.subjective, objective: rawSoap.objective, assessment: rawSoap.assessment, plan: rawSoap.plan },
                  null,
                  2,
                )}
              </pre>
            </details>
          )}
          <section className="rounded-2xl bg-teal-50 p-5 space-y-3">
            <h2 className="font-bold">Simpan ke riwayat dokter</h2>
            <p className="text-sm">
              Salinan saat disimpan tetap ada setelah pasien mencabut QR, namun akan terhapus otomatis jika pasien menghapus akunnya di HEALTY.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void save()}
                disabled={busy}
                className="rounded-xl bg-teal-700 px-4 py-2 text-white disabled:opacity-50"
              >
                {busy ? 'Menyimpan…' : 'Simpan ke riwayat'}
              </button>
              <button type="button" onClick={register} className="rounded-xl border border-teal-700 px-4 py-2 text-teal-900">
                Daftar sebagai dokter
              </button>
              <Link
                href="/masuk?redirect=%2Fsoap%2Fshare"
                onClick={() => writePendingSoapToken(token)}
                className="rounded-xl px-4 py-2 text-teal-900 underline"
              >
                Sudah punya akun? Masuk
              </Link>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
