'use client';

import { DoctorAppointmentItem } from './doctor-appointment-item';
import type { DoctorAppointmentTab } from '@/domain/community/doctor-appointments';
import type { DoctorDashboardState } from './use-doctor-dashboard';

interface TabSpec {
  id: DoctorAppointmentTab;
  label: string;
  hint: string;
  dot: string;
  active: string;
  empty: string;
}

const TABS: TabSpec[] = [
  { id: 'requested', label: 'Menunggu', hint: 'Perlu keputusan Anda', dot: 'bg-amber-500', active: 'border-amber-300 bg-amber-50', empty: 'Belum ada permintaan baru. Permintaan pasien akan muncul di sini.' },
  { id: 'confirmed', label: 'Terkonfirmasi', hint: 'Siap dijalani', dot: 'bg-sky-500', active: 'border-sky-300 bg-sky-50', empty: 'Belum ada janji terkonfirmasi. Terima permintaan di tab Menunggu.' },
  { id: 'history', label: 'Riwayat', hint: 'Selesai atau dibatalkan', dot: 'bg-slate-400', active: 'border-slate-300 bg-slate-50', empty: 'Riwayat konsultasi akan tampil di sini setelah ada yang selesai.' },
];

/** Daftar janji pasien: tiga tab berhitung (menunggu, terkonfirmasi, riwayat) lalu kartu per janji. */
export function DoctorAppointmentsPanel({ dash }: { dash: DoctorDashboardState }) {
  const { counts, apptTab, setApptTab, visibleAppointments } = dash;
  const current = TABS.find((tab) => tab.id === apptTab) ?? TABS[0]!;

  return (
    <section className="space-y-4" aria-label="Daftar permintaan konsultasi">
      <div role="tablist" aria-label="Kategori janji" className="grid grid-cols-3 gap-2 sm:gap-3">
        {TABS.map((tab) => {
          const selected = apptTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setApptTab(tab.id)}
              className={`min-w-0 rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 sm:p-4 ${
                selected ? tab.active : 'border-sky-100 bg-white hover:bg-sky-50/60'
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs font-bold text-navy-900 sm:text-sm">
                <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${tab.dot}`} />
                <span className="truncate">{tab.label}</span>
              </span>
              <span className="mt-1 block text-2xl font-extrabold leading-none text-navy-900 sm:text-3xl">{counts[tab.id]}</span>
              <span className="mt-1 hidden text-xs text-text-muted sm:block">{tab.hint}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" className="space-y-3">
        {visibleAppointments.length === 0 && (
          <div className="rounded-2xl border border-dashed border-sky-200 bg-white p-8 text-center">
            <p className="text-sm font-bold text-navy-900">Tidak ada janji di {current.label.toLowerCase()}</p>
            <p className="mx-auto mt-1 max-w-[44ch] text-sm text-text-muted">{current.empty}</p>
          </div>
        )}
        {visibleAppointments.map((item) => (
          <DoctorAppointmentItem key={item.id} item={item} dash={dash} />
        ))}
      </div>
    </section>
  );
}
