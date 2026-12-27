'use client';

import type { AdminTab } from './use-admin-dashboard';
import type { AdminApplication, AdminUsage } from '@/composition/community';

interface AdminSummaryProps {
  pendingCount: number;
  doctors: AdminApplication[];
  openReportCount: number;
  usage: AdminUsage | null;
  activeTab: AdminTab;
  setActiveTab: (tab: AdminTab) => void;
}

export function AdminSummary({ pendingCount, doctors, openReportCount, usage, activeTab, setActiveTab }: AdminSummaryProps) {
  return (
    <>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl border border-sky-100 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
          Verifikasi Menunggu
        </p>
        <p className="mt-2 text-3xl font-extrabold text-navy-900">{pendingCount}</p>
      </div>
      <div className="rounded-2xl border border-sky-100 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
          Dokter Aktif
        </p>
        <p className="mt-2 text-3xl font-extrabold text-teal-800">
          {doctors.filter((d) => d.doctor_status !== 'suspended').length}
        </p>
      </div>
      <div className="rounded-2xl border border-sky-100 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-rose-700">
          Laporan Terbuka
        </p>
        <p className="mt-2 text-3xl font-extrabold text-rose-700">{openReportCount}</p>
      </div>
      <div className="rounded-2xl border border-sky-100 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
          Sisa Slot Daily Bulan Ini
        </p>
        <p className="mt-2 text-3xl font-extrabold text-navy-900">
          {usage ? usage.remaining_booking_slots : '-'}
        </p>
      </div>
    </div>

    <div className="flex flex-wrap gap-2">
      {(
        [
          ['applications', `Verifikasi Dokter (${pendingCount})`],
          ['doctors', `Dokter Aktif (${doctors.length})`],
          ['reports', `Moderasi Laporan (${openReportCount})`],
          ['audit', 'Kapasitas & Log Audit'],
        ] as const
      ).map(([tab, label]) => (
        <button
          key={tab}
          type="button"
          onClick={() => setActiveTab(tab)}
          className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${
            activeTab === tab
              ? 'bg-navy-900 text-white'
              : 'border border-sky-200 bg-white text-navy-900 hover:bg-sky-50'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
    </>
  );
}
