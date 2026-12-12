'use client';

import { DoctorApplyForm } from './doctor-apply-form';
import type { DoctorDashboardState } from './use-doctor-dashboard';

export function DoctorApplicationPanels({ dash }: { dash: DoctorDashboardState }) {
  const {
    me, applicationState, showApplyForm, busy, setReapplying, followUpProof, setFollowUpProof, uploadFollowUpProof,
  } = dash;
  if (!me) return null;

  return (
    <>
    {applicationState?.view === 'pending' && (
      <section className="rounded-[28px] border border-sky-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
              Menunggu Pemeriksaan Admin
            </span>
            <h2 className="mt-2 text-xl font-bold text-navy-900">
              Pengajuan dokter sedang ditinjau
            </h2>
            <p className="mt-1 text-sm text-text-body">
              Bidang: <strong>{me.specialty || '-'}</strong> · Status bukti:{' '}
              <strong>{me.has_proof ? 'Sudah diunggah' : 'Belum ada foto bukti'}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setReapplying(true)}
            className="rounded-full border border-sky-200 px-4 py-2 text-xs font-bold text-navy-900 hover:bg-sky-50"
          >
            Perbarui Pengajuan
          </button>
        </div>
        {!me.has_proof && (
          <form onSubmit={uploadFollowUpProof} className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 p-4">
            <input
              type="file"
              required
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFollowUpProof(e.target.files?.[0] ?? null)}
              className="text-xs text-navy-900"
            />
            <button
              disabled={busy || !followUpProof}
              className="rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              Unggah Bukti Susulan
            </button>
          </form>
        )}
      </section>
    )}

    {applicationState?.view === 'rejected' && (
      <section className="rounded-[28px] border border-rose-200 bg-rose-50/70 p-6 sm:p-8">
        <span className="inline-block rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-900">
          Pengajuan Perlu Perbaikan
        </span>
        <h2 className="mt-2 text-xl font-bold text-navy-900">Pengajuan dokter ditolak</h2>
        <p className="mt-2 rounded-xl bg-white p-3.5 text-sm text-navy-900">
          <strong>Catatan admin:</strong> {applicationState.note}
        </p>
        <button
          type="button"
          onClick={() => setReapplying(true)}
          className="mt-4 rounded-full bg-navy-900 px-5 py-2.5 text-xs font-bold text-white"
        >
          Ajukan Ulang Verifikasi
        </button>
      </section>
    )}

    {applicationState?.view === 'suspended' && (
      <section className="rounded-[28px] border border-rose-200 bg-rose-50/70 p-6 sm:p-8">
        <span className="inline-block rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-900">
          Akun Ditangguhkan
        </span>
        <h2 className="mt-2 text-xl font-bold text-navy-900">
          Akses konsultasi dokter sedang ditangguhkan
        </h2>
        <p className="mt-2 text-sm text-navy-900">
          {applicationState.note}
        </p>
      </section>
    )}

      {showApplyForm && <DoctorApplyForm dash={dash} />}
    </>
  );
}
