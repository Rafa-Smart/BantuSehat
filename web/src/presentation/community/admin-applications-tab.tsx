'use client';

import { countApplicationsByStatus } from '@/domain/community/doctor-application-view';
import type { AdminApplication } from '@/composition/community';

interface AdminApplicationsTabProps {
  applications: AdminApplication[];
  filteredApps: AdminApplication[];
  pendingCount: number;
  appFilter: 'pending' | 'rejected';
  setAppFilter: (filter: 'pending' | 'rejected') => void;
  notes: Record<string, string>;
  setNotes: (update: (prev: Record<string, string>) => Record<string, string>) => void;
  reviewDoctor: (id: string, approved: boolean) => Promise<void>;
}

export function AdminApplicationsTab({ applications, filteredApps, pendingCount, appFilter, setAppFilter, notes, setNotes, reviewDoctor }: AdminApplicationsTabProps) {
  return (
      <section className="rounded-[28px] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-navy-900">Pengajuan dokter</h2>
          <div className="flex gap-1 rounded-full bg-sky-50 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setAppFilter('pending')}
              className={`rounded-full px-3 py-1.5 ${
                appFilter === 'pending' ? 'bg-navy-900 text-white' : 'text-text-muted'
              }`}
            >
              Menunggu ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setAppFilter('rejected')}
              className={`rounded-full px-3 py-1.5 ${
                appFilter === 'rejected' ? 'bg-navy-900 text-white' : 'text-text-muted'
              }`}
            >
              Ditolak ({countApplicationsByStatus(applications, 'rejected')})
            </button>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {filteredApps.length === 0 && (
            <p className="text-sm text-text-muted">Tidak ada pengajuan pada kategori ini.</p>
          )}
          {filteredApps.map((app) => (
            <article key={app.user_id} className="rounded-2xl border border-sky-100 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-navy-900">{app.display_name}</h3>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    app.has_proof ? 'bg-teal-50 text-teal-800' : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {app.has_proof ? 'Bukti tersedia' : 'Belum unggah bukti'}
                </span>
              </div>
              <p className="mt-1 text-sm text-text-body">
                {app.specialty} · Referensi izin: {app.license_reference}
              </p>
              {app.has_proof && (
                <a
                  href={`/api/healty/community/admin/applications/${app.user_id}/proof`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-sm font-bold text-sky-700 underline"
                >
                  Lihat bukti privat
                </a>
              )}
              <div className="mt-3">
                <input
                  type="text"
                  value={notes[app.user_id] ?? ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [app.user_id]: e.target.value }))}
                  placeholder="Catatan verifikasi atau alasan penolakan (wajib min. 5 karakter jika ditolak)"
                  className="w-full rounded-xl border border-sky-200 px-3 py-2 text-xs"
                />
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={!app.has_proof}
                  onClick={() => void reviewDoctor(app.user_id, true)}
                  className="rounded-full bg-teal-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  Setujui
                </button>
                <button
                  type="button"
                  onClick={() => void reviewDoctor(app.user_id, false)}
                  className="rounded-full border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700"
                >
                  Tolak
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
  );
}
