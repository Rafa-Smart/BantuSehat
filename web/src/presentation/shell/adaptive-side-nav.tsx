'use client';

import type { ReactNode } from 'react';
import {
  CameraIcon,
  ChatIcon,
  DocumentIcon,
  HomeIcon,
  LocationIcon,
} from '../components/icons';

export interface SideNavDestination {
  label: string;
  icon: (props: { size?: number; className?: string }) => ReactNode;
  path: string;
}

export const DEFAULT_SIDE_DESTINATIONS: SideNavDestination[] = [
  { label: 'Beranda', icon: HomeIcon, path: '/app' },
  { label: 'Chat', icon: ChatIcon, path: '/app/chat' },
  { label: 'Pindai', icon: CameraIcon, path: '/app/pindai' },
  { label: 'Radar', icon: LocationIcon, path: '/app/radar' },
  { label: 'Catatan', icon: DocumentIcon, path: '/app/catatan' },
];

export interface AdaptiveSideNavProps {
  currentPath?: string;
  onNavigate?: (path: string) => void;
  destinations?: SideNavDestination[];
  userEmail?: string;
  onLogout?: () => void;
  highContrast?: boolean;
  className?: string;
}

export function AdaptiveSideNav({
  currentPath = '/app',
  onNavigate,
  destinations = DEFAULT_SIDE_DESTINATIONS,
  userEmail,
  onLogout,
  highContrast = false,
  className = '',
}: AdaptiveSideNavProps) {
  return (
    <aside
      role="complementary"
      aria-label="Navigasi samping"
      className={`w-64 fixed left-0 top-0 bottom-0 z-40 flex flex-col justify-between p-4 select-none ${
        highContrast
          ? 'bg-white border-r-2 border-text-main shadow-none'
          : 'bg-white/80 backdrop-blur-xl border-r border-slate-200/80 shadow-xs'
      } ${className}`}
    >
      {/* Bagian Atas: Brand & Versi */}
      <div>
        <div className="flex items-center gap-3 px-2 py-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-navy-800 text-white flex items-center justify-center font-black text-lg shadow-sm shrink-0">
            H
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-extrabold text-navy-800 leading-tight tracking-tight">
              HEALTY
            </h1>
            <p className="text-[11px] font-semibold text-sky-600 truncate">
              MediCore AI v1.0
            </p>
          </div>
        </div>

        {/* Daftar Tautan Navigasi */}
        <nav aria-label="Menu navigasi desktop" className="space-y-1">
          {destinations.map((dest) => {
            const isSelected = dest.path === currentPath;
            const IconComponent = dest.icon;

            return (
              <button
                key={dest.path}
                type="button"
                aria-current={isSelected ? 'page' : undefined}
                onClick={() => onNavigate?.(dest.path)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[14px] text-sm font-semibold transition-all duration-180 cursor-pointer ${
                  isSelected
                    ? 'bg-sky-100 text-navy-800 shadow-xs'
                    : highContrast
                    ? 'text-text-main hover:bg-slate-100'
                    : 'text-text-body hover:text-text-main hover:bg-slate-100/70'
                }`}
              >
                <IconComponent
                  size={20}
                  className={isSelected ? 'text-navy-800' : 'text-slate-500'}
                />
                <span className="truncate">{dest.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bagian Bawah: Tombol Darurat SOS & Akun Pengguna */}
      <div className="pt-4 border-t border-slate-200/70 space-y-3">
        {/* Tombol Cepat Darurat SOS */}
        <a
          href="/sos"
          className="flex items-center justify-between px-3 py-2.5 rounded-[14px] bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold hover:bg-rose-100 transition-colors"
        >
          <span className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
            Darurat 119 SOS
          </span>
          <span className="text-[10px] font-semibold bg-rose-200/60 text-rose-900 px-1.5 py-0.5 rounded">
            Siaga
          </span>
        </a>

        {/* Informasi Akun / Profil */}
        {userEmail || onLogout ? (
          <div className="flex items-center justify-between px-2 pt-1">
            {userEmail ? (
              <div className="min-w-0 pr-2">
                <span className="block text-[11px] font-medium text-text-muted">
                  Masuk sebagai:
                </span>
                <span className="block text-xs font-semibold text-text-main truncate">
                  {userEmail}
                </span>
              </div>
            ) : (
              <div />
            )}
            {onLogout ? (
              <button
                type="button"
                onClick={onLogout}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer shrink-0"
              >
                Keluar
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
