'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import { BinoMascot } from '../components/bino-mascot';
import { BrandMark } from '../components/brand-mark';
import {
  CameraIcon,
  ChatIcon,
  DocumentIcon,
  EmergencySirenIcon,
  HomeIcon,
  LocationIcon,
  SettingsGearIcon,
} from '../components/icons';

export interface SideNavDestination {
  label: string;
  icon: (props: { size?: number; className?: string }) => ReactNode;
  path: string;
}

export const DEFAULT_SIDE_DESTINATIONS: SideNavDestination[] = [
  { label: 'Beranda', icon: HomeIcon, path: '/app' },
  { label: 'Komunitas', icon: ChatIcon, path: '/komunitas' },
  { label: 'Konsultasi', icon: DocumentIcon, path: '/app/konsultasi' },
  { label: 'Chat AI', icon: ChatIcon, path: '/app/chat' },
  { label: 'Chats', icon: ChatIcon, path: '/app/chats' },
  { label: 'Pindai', icon: CameraIcon, path: '/app/pindai' },
  { label: 'Radar', icon: LocationIcon, path: '/app/radar' },
  { label: 'Catatan', icon: DocumentIcon, path: '/app/catatan' },
  { label: 'Pengaturan', icon: SettingsGearIcon, path: '/app/pengaturan' },
];

export const DOCTOR_SIDE_DESTINATIONS: SideNavDestination[] = [
  { label: 'Portal Dokter', icon: DocumentIcon, path: '/app/dokter' },
  { label: 'Komunitas', icon: ChatIcon, path: '/komunitas' },
  { label: 'Chats', icon: ChatIcon, path: '/app/chats' },
  { label: 'Pengaturan', icon: SettingsGearIcon, path: '/app/pengaturan' },
];

export const ADMIN_SIDE_DESTINATIONS: SideNavDestination[] = [
  { label: 'Panel Admin', icon: SettingsGearIcon, path: '/app/admin' },
  { label: 'Pantau Komunitas', icon: ChatIcon, path: '/komunitas' },
  { label: 'Pengaturan', icon: SettingsGearIcon, path: '/app/pengaturan' },
];

export interface AdaptiveSideNavProps {
  currentPath?: string;
  onNavigate?: (path: string) => void;
  destinations?: SideNavDestination[];
  subtitle?: string;
  hidePatientExtras?: boolean;
  userEmail?: string;
  onLogout?: () => void;
  highContrast?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  className?: string;
}

interface SideNavBottomProps {
  hidePatientExtras: boolean;
  collapsed: boolean;
  highContrast: boolean;
  currentPath: string;
  userEmail?: string;
  onLogout?: () => void;
}

function SideNavBottomSection({ hidePatientExtras, collapsed, highContrast, currentPath, userEmail, onLogout }: SideNavBottomProps) {
  return (
    <div className="pt-4 border-t border-slate-200/70 space-y-3">
      {!hidePatientExtras && !collapsed && !highContrast ? (
        <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-sky-100/85 to-white/75 p-3 ring-1 ring-white/90">
          <div className="flex items-center gap-2.5">
            {['/app', '/app/chat'].includes(currentPath) ? (
              <Image src="/dashboard-clone/bce57c5a.webp" alt="Bino 3D" width={348} height={470} unoptimized className="h-16 w-14 shrink-0 object-contain" />
            ) : (
              <BinoMascot pose="waving" className="h-16 w-14 shrink-0" sizes="56px" />
            )}
            <p className="text-[11px] font-semibold leading-snug text-navy-800">Bino menemani langkah pertama Anda.</p>
          </div>
        </div>
      ) : null}
      {!hidePatientExtras ? (
        <a href="/sos" aria-label="Darurat 119 SOS" title={collapsed ? 'Darurat 119 SOS' : undefined} className={`flex items-center py-3 rounded-[16px] bg-rose-50 text-rose-800 text-xs font-bold hover:bg-rose-100 transition-colors ${collapsed ? 'justify-center px-2' : 'justify-between px-3'}`}>
          <span className="flex items-center gap-2">
            <EmergencySirenIcon size={19} className="shrink-0 stroke-[1.6]" />
            {!collapsed && 'Darurat 119 SOS'}
          </span>
        </a>
      ) : null}
      {collapsed && userEmail ? (
        <div className="flex h-11 items-center justify-center text-text-muted" title={`Masuk sebagai ${userEmail}`} aria-label={`Masuk sebagai ${userEmail}`}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
        </div>
      ) : null}
      {collapsed && onLogout ? (
        <button type="button" onClick={onLogout} aria-label="Keluar" title="Keluar" className="w-full h-11 rounded-2xl flex items-center justify-center text-text-muted hover:bg-white/80 hover:text-rose-700 transition-colors">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 16l4-4-4-4M19 12H9" /></svg>
        </button>
      ) : null}
      {!collapsed && (userEmail || onLogout) ? (
        <div className="flex items-center justify-between px-2 pt-1">
          {userEmail ? (
            <div className="min-w-0 pr-2">
              <span className="block text-[11px] font-medium text-text-muted">Masuk sebagai:</span>
              <span className="block text-xs font-semibold text-text-main truncate">{userEmail}</span>
            </div>
          ) : (
            <div />
          )}
          {onLogout ? (
            <button type="button" onClick={onLogout} className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer shrink-0">Keluar</button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function AdaptiveSideNav({
  currentPath = '/app',
  onNavigate,
  destinations = DEFAULT_SIDE_DESTINATIONS,
  subtitle = 'Ruang kesehatan Anda',
  hidePatientExtras = false,
  userEmail,
  onLogout,
  highContrast = false,
  collapsed = false,
  onToggleCollapse,
  className = '',
}: AdaptiveSideNavProps) {
  return (
    <aside
      role="complementary"
      aria-label="Navigasi samping"
      data-collapsed={collapsed}
      className={`fixed left-2 top-4 bottom-4 z-40 flex flex-col justify-between p-3 rounded-[28px] select-none overflow-x-hidden overflow-y-auto transition-[width] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${collapsed ? 'w-[72px]' : 'w-[216px] xl:w-60'} ${
        highContrast
          ? 'bg-white ring-2 ring-text-main shadow-none'
          : 'bg-white/76 backdrop-blur-xl ring-1 ring-white/90 shadow-[0_18px_65px_rgba(30,87,105,0.10)]'
      } ${className}`}
    >
      {/* Bagian Atas: Brand & Versi */}
      <div>
        <div className={`flex items-center gap-3 py-3 mb-2 ${collapsed ? 'justify-center' : 'px-2'}`}>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sky-100 ring-1 ring-white/90">
            <BrandMark className="h-9 w-9" />
          </div>
          <div aria-hidden={collapsed} className={`min-w-0 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${collapsed ? 'max-w-0 opacity-0' : 'max-w-40 opacity-100'}`}>
            <h1 className="text-base font-extrabold text-navy-800 leading-tight tracking-tight">
              BantuSehat
            </h1>
            <p className="text-[11px] font-semibold text-sky-600 truncate">
              {subtitle}
            </p>
          </div>
        </div>

        {onToggleCollapse ? (
          <button type="button" onClick={onToggleCollapse} aria-label={collapsed ? 'Perluas navigasi' : 'Ciutkan navigasi'} title={collapsed ? 'Perluas navigasi' : 'Ciutkan navigasi'} className={`mb-5 flex h-10 items-center rounded-2xl text-text-muted hover:bg-white/80 hover:text-navy-800 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${collapsed ? 'w-full justify-center' : 'w-full justify-between px-3'}`}>
            {!collapsed && <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">Navigasi</span>}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${collapsed ? 'rotate-180' : ''}`}><path d="m15 18-6-6 6-6" /></svg>
          </button>
        ) : null}

        {/* Daftar Tautan Navigasi */}
        <nav aria-label="Menu navigasi desktop" className="space-y-1">
          {destinations.map((dest) => {
            const isSelected =
              dest.path === currentPath ||
              (dest.path === '/app' && ['/app/skrining', '/app/pengingat'].includes(currentPath)) ||
              (dest.path === '/app/pindai' && currentPath === '/app/scan') ||
              (dest.path === '/app/konsultasi' && currentPath.startsWith('/app/konsultasi'));
            const IconComponent = dest.icon;

            return (
              <button
                key={dest.path}
                type="button"
                aria-label={dest.label}
                title={collapsed ? dest.label : undefined}
                aria-current={isSelected ? 'page' : undefined}
                onClick={() => onNavigate?.(dest.path)}
                className={`w-full flex items-center gap-3 py-3 rounded-[16px] text-sm font-semibold transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] cursor-pointer [&_svg]:stroke-[1.6] ${collapsed ? 'justify-center px-2' : 'px-3.5'} ${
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
                <span aria-hidden={collapsed} className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${collapsed ? 'max-w-0 opacity-0' : 'max-w-36 opacity-100'}`}>{dest.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bagian Bawah: Tombol Darurat SOS & Akun Pengguna */}
      <SideNavBottomSection
        hidePatientExtras={hidePatientExtras}
        collapsed={collapsed}
        highContrast={highContrast}
        currentPath={currentPath}
        userEmail={userEmail}
        onLogout={onLogout}
      />
    </aside>
  );
}
