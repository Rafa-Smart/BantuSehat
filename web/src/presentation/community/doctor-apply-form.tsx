'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import {
  PROFESSION_SUGGESTIONS,
  PROFESSION_TYPE_LABEL,
  SIP_EXAMPLE,
  STR_EXAMPLE,
  type ProfessionType,
} from '@/domain/community/doctor-credentials';
import type { DoctorDashboardState } from './use-doctor-dashboard';

const FIELD = 'mt-2 block w-full rounded-xl border border-sky-200 bg-white p-3 text-sm font-normal text-navy-900';
const LABEL = 'text-sm font-semibold text-navy-900';
const HINT = 'mt-1 block text-xs font-normal text-text-muted';

export function DoctorApplyForm({ dash }: { dash: DoctorDashboardState }) {
  const {
    busy, reapplying, setReapplying, specialty, setSpecialty, license, setLicense,
    sip, setSip, professionType, setProfessionType, legalName, setLegalName, setProof, apply,
  } = dash;

  return (
    <section className="rounded-[28px] bg-white p-6 sm:p-8">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Ajukan akun dokter</h2>
          <p className="mt-2 max-w-2xl text-sm text-text-body">
            Isi data <strong>persis seperti yang tertera pada STR/SIP</strong> Anda. Admin akan
            mencocokkannya dengan data resmi Konsil Kesehatan Indonesia. Lencana dan jadwal baru
            aktif setelah diverifikasi.
          </p>
        </div>
        {reapplying && (
          <button type="button" onClick={() => setReapplying(false)} className="text-xs font-bold text-sky-700">
            Batal
          </button>
        )}
      </div>

      <form onSubmit={apply} className="mt-6 grid gap-5 sm:grid-cols-2">
        <fieldset className="sm:col-span-2">
          <legend className={LABEL}>Jenis profesi</legend>
          <div className="mt-2 inline-flex gap-1 rounded-full bg-sky-50 p-1 text-sm font-bold" role="radiogroup">
            {(Object.keys(PROFESSION_TYPE_LABEL) as ProfessionType[]).map((type) => (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={professionType === type}
                onClick={() => setProfessionType(type)}
                className={`rounded-full px-4 py-2 ${
                  professionType === type ? 'bg-navy-900 text-white' : 'text-text-muted'
                }`}
              >
                {PROFESSION_TYPE_LABEL[type]}
              </button>
            ))}
          </div>
          <span className={HINT}>Tenaga Medis: dokter dan dokter gigi. Tenaga Kesehatan: perawat, bidan, apoteker, dan lainnya.</span>
        </fieldset>

        <label className={`${LABEL} sm:col-span-2`}>
          Nama lengkap sesuai STR/SIP
          <input
            required
            minLength={3}
            maxLength={120}
            value={legalName}
            onChange={(e) => setLegalName(e.target.value)}
            placeholder="Nama beserta gelar, persis seperti di dokumen"
            autoComplete="name"
            className={FIELD}
          />
        </label>

        <label className={LABEL}>
          Profesi / bidang praktik
          <input
            required
            minLength={2}
            maxLength={100}
            list="profession-suggestions"
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            placeholder={professionType === 'tenaga_medis' ? 'Contoh: Dokter Spesialis Anak' : 'Contoh: Perawat'}
            className={FIELD}
          />
          <datalist id="profession-suggestions">
            {PROFESSION_SUGGESTIONS[professionType].map((name) => <option key={name} value={name} />)}
          </datalist>
          <span className={HINT}>Pilih dari saran atau ketik sendiri, sesuai tulisan di dokumen.</span>
        </label>

        <label className={LABEL}>
          Nomor STR
          <input
            required
            minLength={5}
            maxLength={60}
            inputMode="numeric"
            value={license}
            onChange={(e) => setLicense(e.target.value)}
            placeholder={`Contoh: ${STR_EXAMPLE}`}
            className={FIELD}
          />
          <span className={HINT}>
            Isi <strong>nomor STR saja</strong>, tanpa tulisan &ldquo;STR&rdquo;. Situs KKI hanya bisa mencari lewat nomor STR.
          </span>
        </label>

        <label className={LABEL}>
          Nomor SIP <span className="font-normal text-text-muted">(opsional)</span>
          <input
            maxLength={60}
            value={sip}
            onChange={(e) => setSip(e.target.value)}
            placeholder={`Contoh: ${SIP_EXAMPLE}`}
            className={FIELD}
          />
          <span className={HINT}>Isi nomor SIP bila ada, tanpa tulisan &ldquo;SIP&rdquo;. Tidak menggantikan STR.</span>
        </label>

        <label className={`${LABEL} sm:col-span-2`}>
          Foto bukti kewenangan
          <input
            type="file"
            required
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setProof(e.target.files?.[0] ?? null)}
            className={FIELD}
          />
          <span className={HINT}>Foto STR (disarankan, plus SIP bila ada) yang terbaca jelas (JPEG/PNG/WebP, maksimal 5 MB).</span>
        </label>

        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <button
            disabled={busy}
            className="rounded-full bg-navy-900 px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? <><BusySkeleton /> Mengirim…</> : 'Kirim untuk diverifikasi'}
          </button>
          <p className="text-xs text-text-muted">
            Data dan foto hanya terlihat oleh admin, tidak tampil di profil publik.
          </p>
        </div>
      </form>
    </section>
  );
}
