'use client';

import { countCompletedAppointments } from '@/domain/community/doctor-appointments';
import type { DoctorDashboardState } from './use-doctor-dashboard';

export function DoctorStats({ dash }: { dash: DoctorDashboardState }) {
  const { counts, slots, appointments } = dash;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl border border-sky-100 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
          Permintaan Menunggu
        </p>
        <p className="mt-2 text-3xl font-extrabold text-navy-900">{counts.requested}</p>
      </div>
      <div className="rounded-2xl border border-sky-100 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
          Terkonfirmasi
        </p>
        <p className="mt-2 text-3xl font-extrabold text-teal-800">{counts.confirmed}</p>
      </div>
      <div className="rounded-2xl border border-sky-100 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
          Slot Terbuka
        </p>
        <p className="mt-2 text-3xl font-extrabold text-navy-900">{slots.length}</p>
      </div>
      <div className="rounded-2xl border border-sky-100 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Konsultasi Selesai
        </p>
        <p className="mt-2 text-3xl font-extrabold text-emerald-700">
          {countCompletedAppointments(appointments)}
        </p>
      </div>
    </div>
  );
}
