'use client';

import { professionTypeLabel } from '@/domain/community/doctor-credentials';
import { formatCommunityDateTime } from '@/domain/community/community-format';
import type { AdminApplication } from '@/composition/community';

interface AdminDoctorsTabProps {
  doctors: AdminApplication[];
  doctorQuery: string;
  setDoctorQuery: (value: string) => void;
  notes: Record<string, string>;
  setNotes: (update: (prev: Record<string, string>) => Record<string, string>) => void;
  toggleDoctorSuspension: (doc: AdminApplication, suspended: boolean) => Promise<void>;
}

export function AdminDoctorsTab({ doctors, doctorQuery, setDoctorQuery, notes, setNotes, toggleDoctorSuspension }: AdminDoctorsTabProps) {
  return (
      <section className="rounded-[28px] bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-navy-900">Manajemen dokter aktif &amp; ditangguhkan</h2>
          <input
            type="search"
            value={doctorQuery}
            onChange={(e) => setDoctorQuery(e.target.value)}
            placeholder="Cari nama atau spesialisasi dokter…"
            className="w-full max-w-xs rounded-full border border-sky-200 px-4 py-2.5 text-sm text-navy-900 outline-none focus:border-sky-500"
          />
        </div>
        <div className="mt-5 space-y-4">
          {doctors.length === 0 && (
            <p className="text-sm text-text-muted">Belum ada dokter terverifikasi.</p>
          )}
          {doctors
            .filter((doc) => {
              const q = doctorQuery.trim().toLowerCase();
              if (!q) return true;
              return (
                doc.display_name.toLowerCase().includes(q) ||
                (doc.specialty ?? '').toLowerCase().includes(q)
              );
            })
            .map((doc) => {
            const isSuspended = doc.doctor_status === 'suspended';
            return (
              <article key={doc.user_id} className="rounded-2xl border border-sky-100 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-navy-900">{doc.legal_name || doc.display_name}</h3>
                    <p className="break-words text-sm text-text-muted">
                      {professionTypeLabel(doc.profession_type)} · {doc.specialty}
                    </p>
                    <p className="break-all text-xs text-text-muted">{doc.license_reference}</p>
                    {doc.updated_at && (
                      <p className="text-xs text-text-muted">
                        {isSuspended ? 'Ditangguhkan' : 'Diaktifkan'} pada {formatCommunityDateTime(doc.updated_at)}
                      </p>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                      isSuspended ? 'bg-rose-100 text-rose-900' : 'bg-teal-50 text-teal-800'
                    }`}
                  >
                    {isSuspended ? 'Ditangguhkan' : 'Aktif'}
                  </span>
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={notes[doc.user_id] ?? ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [doc.user_id]: e.target.value }))}
                    placeholder="Catatan penangguhan / aktivasi kembali…"
                    aria-label="Catatan penangguhan atau aktivasi kembali" className="min-w-0 flex-1 rounded-xl border border-sky-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-500"
                  />
                  {isSuspended ? (
                    <button
                      type="button"
                      onClick={() => void toggleDoctorSuspension(doc, false)}
                      className="rounded-full bg-teal-700 px-5 py-2.5 text-sm font-bold text-white"
                    >
                      Aktifkan Kembali
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void toggleDoctorSuspension(doc, true)}
                      className="rounded-full border border-rose-200 px-5 py-2.5 text-sm font-bold text-rose-700"
                    >
                      Tangguhkan
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
  );
}
