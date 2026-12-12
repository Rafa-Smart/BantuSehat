'use client';

import { DoctorAppointmentItem } from './doctor-appointment-item';
import type { DoctorDashboardState } from './use-doctor-dashboard';

export function DoctorAppointmentsPanel({ dash }: { dash: DoctorDashboardState }) {
  const { counts, apptTab, setApptTab, visibleAppointments } = dash;

  return (
    <section className="rounded-[28px] bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Permintaan konsultasi</h2>
          <p className="mt-1 text-sm text-text-muted">
            Tinjau permintaan pasien sebelum jadwal dimulai.
          </p>
        </div>
        <div className="flex gap-1 rounded-full bg-sky-50 p-1 text-xs font-bold">
          {(
            [
              ['requested', `Menunggu (${counts.requested})`],
              ['confirmed', `Terkonfirmasi (${counts.confirmed})`],
              ['history', `Riwayat (${counts.history})`],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setApptTab(tab)}
              className={`rounded-full px-3 py-1.5 ${
                apptTab === tab ? 'bg-navy-900 text-white' : 'text-text-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {visibleAppointments.length === 0 && (
          <p className="rounded-2xl bg-sky-50 p-5 text-sm text-text-body">
            Tidak ada janji pada kategori ini.
          </p>
        )}
        {visibleAppointments.map((item) => (
          <DoctorAppointmentItem key={item.id} item={item} dash={dash} />
        ))}
      </div>
    </section>
  );
}
