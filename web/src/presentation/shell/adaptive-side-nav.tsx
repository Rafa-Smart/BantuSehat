'use client';

import type { ReactNode } from 'react';
import { SideNavPlaceholder } from './app-shell-placeholder';
import { BrandMark } from '../components/brand-mark';
import {
  AlarmIcon,
  CalendarIcon,
  CameraIcon,
  ChatIcon,
  DocumentIcon,
  EmergencySirenIcon,
  HomeIcon,
  LocationIcon,
  SettingsGearIcon,
  EyeAcuityIcon,
  HealthAndSafetyIcon,
  LocalHospitalIcon,
  MicIcon,
  PhoneInTalkIcon,
  UserCircleIcon,
} from '../components/icons';

export interface SideNavDestination {
  label: string;
  icon: (props: { size?: number; className?: string }) => ReactNode;
  path: string;
  category?: string;
}

export const DEFAULT_SIDE_DESTINATIONS: SideNavDestination[] = [
  { label: 'Beranda', icon: HomeIcon, path: '/app', category: 'Utama' },
  { label: 'Deteksi Dini', icon: EyeAcuityIcon, path: '/app/deteksi-dini', category: 'Pemeriksaan' },
  { label: 'Wawancara', icon: MicIcon, path: '/app/skrining', category: 'Pemeriksaan' },
  { label: 'Pindai', icon: CameraIcon, path: '/app/pindai', category: 'Pemeriksaan' },
  { label: 'Konsultasi', icon: LocalHospitalIcon, path: '/app/konsultasi', category: 'Konsultasi & komunitas' },
  { label: 'Chat AI', icon: HealthAndSafetyIcon, path: '/app/chat', category: 'Konsultasi & komunitas' },
  { label: 'Komunitas', icon: ChatIcon, path: '/komunitas', category: 'Konsultasi & komunitas' },
  { label: 'Chats', icon: ChatIcon, path: '/app/chats', category: 'Konsultasi & komunitas' },
  { label: 'Radar', icon: LocationIcon, path: '/app/radar', category: 'Aktivitas saya' },
  { label: 'Pengingat', icon: AlarmIcon, path: '/app/pengingat', category: 'Aktivitas saya' },
  { label: 'Catatan', icon: DocumentIcon, path: '/app/catatan', category: 'Aktivitas saya' },
  { label: 'Pengaturan', icon: SettingsGearIcon, path: '/app/pengaturan', category: 'Akun' },
];

export const DOCTOR_SIDE_DESTINATIONS: SideNavDestination[] = [
  { label: 'Portal Dokter', icon: LocalHospitalIcon, path: '/app/dokter', category: 'Utama' },
  { label: 'Permintaan Konsultasi', icon: PhoneInTalkIcon, path: '/app/dokter/permintaan', category: 'Layanan' },
  { label: 'Kalender Jadwal', icon: CalendarIcon, path: '/app/dokter/jadwal', category: 'Layanan' },
  { label: 'Catatan Pasien', icon: DocumentIcon, path: '/app/dokter/catatan', category: 'Layanan' },
  { label: 'Komunitas', icon: ChatIcon, path: '/komunitas', category: 'Komunikasi' },
  { label: 'Chats', icon: ChatIcon, path: '/app/chats', category: 'Komunikasi' },
  { label: 'Pengaturan', icon: SettingsGearIcon, path: '/app/pengaturan', category: 'Akun' },
];

export const ADMIN_SIDE_DESTINATIONS: SideNavDestination[] = [
  { label: 'Panel Admin', icon: UserCircleIcon, path: '/app/admin', category: 'Utama' },
  { label: 'Pantau Komunitas', icon: ChatIcon, path: '/komunitas', category: 'Komunitas' },
  { label: 'Pengaturan', icon: SettingsGearIcon, path: '/app/pengaturan', category: 'Akun' },
];

export interface AdaptiveSideNavProps {
  currentPath?: string;
  onNavigate?: (path: string) => void;
  onPrefetch?: (path: string) => void;
  destinations?: SideNavDestination[];
  subtitle?: string;
  hidePatientExtras?: boolean;
  userEmail?: string;
  onLogout?: () => void;
  highContrast?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  className?: string;
  loading?: boolean;
}

interface SideNavBottomProps {
  hidePatientExtras: boolean;
  collapsed: boolean;
  userEmail?: string;
  onLogout?: () => void;
}

function SideNavBottomSection({ hidePatientExtras, collapsed, userEmail, onLogout }: SideNavBottomProps) {
  return (
    <div className={`border-t border-slate-200/70 ${collapsed ? 'space-y-2 pt-3' : 'space-y-3 pt-4'}`}>
      {!hidePatientExtras ? (
        <a href="/sos" aria-label="Darurat 119 SOS" title={collapsed ? 'Darurat 119 SOS' : undefined} className={`flex items-center bg-rose-50 text-rose-800 text-xs font-bold hover:bg-rose-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 ${collapsed ? 'mx-auto size-11 justify-center rounded-2xl' : 'justify-between rounded-[16px] px-3 py-3'}`}>
          <span className="flex items-center gap-2">
            <EmergencySirenIcon size={collapsed ? 24 : 19} className="shrink-0 stroke-[1.6]" />
            {!collapsed && 'Darurat 119 SOS'}
          </span>
        </a>
      ) : null}
      {collapsed && onLogout ? (
        <button type="button" onClick={onLogout} aria-label="Keluar" title={userEmail ? `Keluar (${userEmail})` : 'Keluar'} className="mx-auto flex size-11 items-center justify-center rounded-2xl text-text-muted transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 16l4-4-4-4M19 12H9" /></svg>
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
  onPrefetch,
  destinations = DEFAULT_SIDE_DESTINATIONS,
  subtitle = 'Ruang kesehatan Anda',
  hidePatientExtras = false,
  userEmail,
  onLogout,
  highContrast = false,
  collapsed = false,
  onToggleCollapse,
  className = '',
  loading = false,
}: AdaptiveSideNavProps) {
  return (
    <aside
      role="complementary"
      aria-label="Navigasi samping"
      data-collapsed={collapsed}
      className={`sticky top-3 flex max-h-[calc(100dvh-1.5rem)] w-full flex-col justify-between overflow-x-hidden overflow-y-auto rounded-2xl border border-slate-200 select-none ${collapsed ? 'p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : 'p-3'} ${
        highContrast
          ? 'bg-white ring-2 ring-text-main shadow-none'
          : 'bg-white'
      } ${className}`}
    >
      {/* Bagian Atas: Brand & Versi */}
      <div>
        <div className={`flex items-center gap-3 ${collapsed ? 'mb-2 justify-center py-2' : 'mb-2 px-2 py-3'}`}>
          <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sky-100 ring-1 ring-white/90 ${collapsed ? 'size-11 rounded-2xl' : 'h-10 w-10'}`}>
            <BrandMark className={collapsed ? 'h-11 w-11' : 'h-9 w-9'} />
          </div>
          <div aria-hidden={collapsed} className={`min-w-0 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${collapsed ? 'max-w-0 opacity-0' : 'max-w-40 opacity-100'}`}>
            <p className="text-base font-extrabold text-navy-800 leading-tight tracking-tight">
              BantuSehat
            </p>
            <p className="text-[11px] font-semibold text-sky-600 truncate">
              {subtitle}
            </p>
          </div>
        </div>

        {onToggleCollapse ? (
          <button type="button" onClick={onToggleCollapse} aria-label={collapsed ? 'Perluas navigasi' : 'Ciutkan navigasi'} aria-expanded={!collapsed} title={collapsed ? 'Perluas navigasi' : 'Ciutkan navigasi'} className={`mb-3 flex items-center border border-sky-200/80 bg-sky-50/90 text-navy-800 shadow-sm transition-[background-color,transform] duration-200 hover:bg-sky-100 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${collapsed ? 'mx-auto size-11 justify-center rounded-2xl' : 'h-10 w-full justify-between rounded-xl px-3'}`}>
            {!collapsed && <span className="text-xs font-bold">Ciutkan menu</span>}
            <svg width={collapsed ? 22 : 18} height={collapsed ? 22 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${collapsed ? 'rotate-180' : ''}`}><path d="m15 18-6-6 6-6" /></svg>
          </button>
        ) : null}

        {/* Daftar Tautan Navigasi */}
        <nav aria-label="Menu navigasi desktop" aria-busy={loading} className={collapsed ? 'space-y-1' : 'space-y-0.5'}>
          {loading ? <SideNavPlaceholder collapsed={collapsed} /> : destinations.map((dest, index) => {
            const showCategory = dest.category && (index === 0 || destinations[index - 1]?.category !== dest.category);
            const isSelected =
              dest.path === currentPath ||
              (dest.path === '/app/pindai' && currentPath === '/app/scan') ||
              (dest.path === '/app/konsultasi' && currentPath.startsWith('/app/konsultasi'));
            const IconComponent = dest.icon;

            return (
              <div key={dest.path}>
              {showCategory && collapsed && index > 0 ? <div aria-hidden="true" className="mx-3 my-2 border-t border-slate-200" /> : null}
              {showCategory ? <div aria-hidden={collapsed} className={`px-3 pt-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 ${collapsed ? 'sr-only' : ''}`}>{dest.category}</div> : null}
              <button
                type="button"
                aria-label={dest.label}
                title={collapsed ? dest.label : undefined}
                aria-current={isSelected ? 'page' : undefined}
                onClick={() => onNavigate?.(dest.path)}
                onPointerEnter={(event) => {
                  if (!isSelected && event.pointerType === 'mouse') onPrefetch?.(dest.path);
                }}
                className={`flex items-center text-[13px] font-semibold transition-[background-color,color,transform] duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-600 active:scale-[0.98] [&_svg]:stroke-[1.8] ${collapsed ? 'mx-auto size-11 justify-center rounded-2xl' : 'w-full gap-3 rounded-[14px] px-3 py-2'} ${
                  isSelected
                    ? `bg-sky-100 text-navy-800 shadow-xs ${collapsed ? 'ring-1 ring-sky-300' : ''}`
                    : highContrast
                    ? 'text-text-main hover:bg-slate-100'
                    : 'text-text-body hover:text-text-main hover:bg-slate-100/70'
                }`}
              >
                <IconComponent
                  size={collapsed ? 24 : 20}
                  className={`shrink-0 ${isSelected ? 'text-navy-800' : collapsed ? 'text-slate-600' : 'text-slate-500'}`}
                />
                <span aria-hidden={collapsed} className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${collapsed ? 'max-w-0 opacity-0' : 'max-w-44 opacity-100'}`}>{dest.label}</span>
              </button>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Bagian Bawah: Tombol Darurat SOS & Akun Pengguna */}
      {!loading ? <SideNavBottomSection
        hidePatientExtras={hidePatientExtras}
        collapsed={collapsed}
        userEmail={userEmail}
        onLogout={onLogout}
      /> : <div className="space-y-3 border-t border-slate-200/70 pt-4" aria-hidden="true"><div className="h-11 rounded-xl bg-slate-100" /><div className="h-9 rounded-xl bg-slate-100" /></div>}
    </aside>
  );
}
