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
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <div className="rounded-2xl border border-sky-100 bg-white p-4 sm:p-5">
        <p className="text-[11px] font-bold uppercase leading-tight tracking-wider sm:text-xs text-amber-700">
          Verifikasi Menunggu
        </p>
        <p className="mt-1.5 text-2xl font-extrabold sm:mt-2 sm:text-3xl text-navy-900">{pendingCount}</p>
      </div>
      <div className="rounded-2xl border border-sky-100 bg-white p-4 sm:p-5">
        <p className="text-[11px] font-bold uppercase leading-tight tracking-wider sm:text-xs text-teal-800">
          Dokter Aktif
        </p>
        <p className="mt-1.5 text-2xl font-extrabold sm:mt-2 sm:text-3xl text-teal-800">
          {doctors.filter((d) => d.doctor_status !== 'suspended').length}
        </p>
      </div>
      <div className="rounded-2xl border border-sky-100 bg-white p-4 sm:p-5">
        <p className="text-[11px] font-bold uppercase leading-tight tracking-wider sm:text-xs text-rose-700">
          Laporan Terbuka
        </p>
        <p className="mt-1.5 text-2xl font-extrabold sm:mt-2 sm:text-3xl text-rose-700">{openReportCount}</p>
      </div>
      <div className="rounded-2xl border border-sky-100 bg-white p-4 sm:p-5">
        <p className="text-[11px] font-bold uppercase leading-tight tracking-wider sm:text-xs text-sky-700">
          Sisa Slot Daily Bulan Ini
        </p>
        <p className="mt-1.5 text-2xl font-extrabold sm:mt-2 sm:text-3xl text-navy-900">
          {usage ? usage.remaining_booking_slots : '-'}
        </p>
      </div>
    </div>

    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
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
          className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold transition ${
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
