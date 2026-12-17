'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { clearDoctorIntent } from '@/composition/doctor-intent';
import type { DoctorDashboardState } from './use-doctor-dashboard';

function backToPatientHome() {
  clearDoctorIntent();
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign('/app');
}

export function DoctorApplyForm({ dash }: { dash: DoctorDashboardState }) {
  const { me, busy, reapplying, setReapplying, specialty, setSpecialty, license, setLicense, setProof, apply } = dash;

  return (
    <section className="rounded-[28px] bg-white p-6 sm:p-8">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold text-navy-900">Ajukan akun dokter</h2>
        {reapplying && (
          <button
            type="button"
            onClick={() => setReapplying(false)}
            className="text-xs font-bold text-sky-700"
          >
            Batal
          </button>
        )}
      </div>
      <p className="mt-2 text-sm text-text-body">
        Lengkapi bidang praktik, nomor STR/SIP, dan foto bukti kewenangan. Lencana dan jadwal
        baru aktif setelah diverifikasi admin.
      </p>
      {me?.role === 'patient' && (
        <button type="button" onClick={backToPatientHome} className="mt-3 text-xs font-bold text-sky-700 underline">
          Saya bukan dokter, kembali ke beranda pasien
        </button>
      )}
      <form onSubmit={apply} className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-navy-900">
          Bidang praktik
          <input
            required
            minLength={2}
            maxLength={100}
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            placeholder="Contoh: Dokter Umum / Penyakit Dalam"
            className="mt-2 block w-full rounded-xl border border-sky-200 p-3"
          />
        </label>
        <label className="text-sm font-semibold text-navy-900">
          Nomor referensi izin profesi (STR/SIP)
          <input
            required
            minLength={5}
            maxLength={160}
            value={license}
            onChange={(e) => setLicense(e.target.value)}
            placeholder="Contoh: STR-3111100..."
            className="mt-2 block w-full rounded-xl border border-sky-200 p-3"
          />
        </label>
        <label className="text-sm font-semibold text-navy-900 sm:col-span-2">
          Foto bukti kewenangan (JPEG/PNG/WebP, maksimal 5 MB)
          <input
            type="file"
            required
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setProof(e.target.files?.[0] ?? null)}
            className="mt-2 block w-full rounded-xl border border-sky-200 p-3"
          />
        </label>
        <button
          disabled={busy}
          className="rounded-full bg-navy-900 px-6 py-3 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2 sm:justify-self-start"
        >
          {busy ? <><BusySkeleton /> Mengirim…</> : 'Kirim untuk diverifikasi'}
        </button>
      </form>
      <p className="mt-4 text-xs text-text-muted">
        Nomor referensi dan foto bukti hanya ditampilkan kepada admin, bukan di profil publik.
      </p>
    </section>
  );
}
