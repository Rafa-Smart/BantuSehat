'use client';

import type { StoredAccountSession } from '@/domain/entities/multi-account';
import { CheckCircleIcon } from '../components/icons';

interface AccountProfileCardProps {
  activeAccount: StoredAccountSession | null | undefined;
  onLogout?: () => void;
  onLogoutAll?: () => void;
}

export function AccountProfileCard({ activeAccount, onLogout, onLogoutAll }: AccountProfileCardProps) {
  return (
        <section
          id="panel-akun"
          role="tabpanel"
          aria-labelledby="tab-akun"
          className="settings-card lg:col-span-8 p-6 sm:p-7 flex flex-col justify-between"
        >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf3f5] pb-4 mb-6">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-extrabold text-emerald-800 uppercase tracking-wider">
              Sesi Pasien Aktif
            </span>
          </div>
          <span className="text-xs px-3 py-1 rounded-full bg-[#eaf6f7] text-[#0c5260] font-bold border border-[#d7ecee]">
            Penyedia: {activeAccount?.provider === 'google' ? 'Google Workspace / OAuth' : 'Email Terverifikasi'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="relative shrink-0">
            {activeAccount?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeAccount.avatarUrl}
                alt={activeAccount.displayName || 'Avatar Pasien'}
                className="w-20 h-20 rounded-2xl object-cover ring-2 ring-[#cce6ea] shadow-xs"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#d5f1ef] to-[#e9f5fb] text-[#0b4057] flex items-center justify-center font-black text-2xl ring-2 ring-[#cce6ea]">
                {activeAccount?.displayName ? activeAccount.displayName.charAt(0).toUpperCase() : 'P'}
              </div>
            )}
            <div
              className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs ring-2 ring-white"
              title="Terverifikasi"
            >
              <CheckCircleIcon size={14} />
            </div>
          </div>

          <div className="space-y-1.5 flex-1 min-w-0">
            <h2
              id="active-profile-heading"
              className="text-2xl font-extrabold text-[#0b2d3d] tracking-tight truncate"
            >
              {activeAccount?.nickname || activeAccount?.displayName || 'Pengguna Pasien'}
            </h2>
            <p className="text-sm font-semibold text-[#4d6977] truncate">
              {activeAccount?.email || 'pasien@bantusehat.id'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#294957] bg-[#f3f7f8] px-2.5 py-1 rounded-lg border border-[#e1eaef]">
                NIK: 3201************
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                Ringkasan Kesehatan: Pratinjau
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-7 pt-4 border-t border-[#edf3f5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-semibold text-[#526e7b]">
          <span>
            UUID Sesi:{' '}
            <code className="text-[#0b2d3d] font-mono text-[11px] bg-[#f3f7f8] px-1.5 py-0.5 rounded">
              {activeAccount?.userId || 'session-active'}
            </code>
          </span>
          <span>
            Aktivitas Terakhir:{' '}
            <strong className="text-[#0b2d3d] font-bold">
              {activeAccount?.lastActiveAt
                ? new Date(activeAccount.lastActiveAt).toLocaleString('id-ID')
                : 'Baru saja'}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {onLogout ? (
            <button
              type="button"
              onClick={onLogout}
              className="text-xs font-bold text-[#4d6977] hover:text-[#0b4057] hover:underline cursor-pointer"
            >
              Keluar dari Akun Ini
            </button>
          ) : null}
          {onLogoutAll ? (
            <button
              type="button"
              onClick={onLogoutAll}
              className="text-xs font-bold text-rose-700 hover:text-rose-800 hover:underline cursor-pointer"
            >
              Keluar dari Semua Akun di Perangkat
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
