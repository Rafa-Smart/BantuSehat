'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { GlassBackdrop } from '../components/glass-backdrop';
import {
  DEFAULT_NAV_DESTINATIONS,
  FloatingNavDock,
} from '../components/floating-nav-dock';
import { AdaptiveSideNav } from './adaptive-side-nav';
import { PatientConsentRepositoryImpl } from '@/data/patient-consent/patient-consent-repository-impl';

export interface AppShellProps {
  children: ReactNode;
  title?: string;
  currentPath?: string;
  onNavigate?: (path: string, index: number) => void;
  showNav?: boolean;
  userEmail?: string;
  onLogout?: () => void;
  highContrast?: boolean;
  className?: string;
}

const PATH_TO_INDEX: Record<string, number> = {
  '/app': 0,
  '/app/skrining': 0,
  '/app/chat': 1,
  '/app/pindai': 2,
  '/app/scan': 2,
  '/app/radar': 3,
  '/app/catatan': 4,
  '/app/pengingat': 0,
};

export function AppShell({
  children,
  title,
  currentPath = '/app',
  onNavigate,
  showNav = true,
  userEmail,
  onLogout,
  highContrast = false,
  className = '',
}: AppShellProps) {
  const currentIndex = PATH_TO_INDEX[currentPath] ?? 0;
  const [needsConsent, setNeedsConsent] = useState(false);

  useEffect(() => {
    if (!showNav || typeof window === 'undefined') return;
    if (currentPath.startsWith('/consent') || currentPath.startsWith('/sos')) return;

    let isMounted = true;
    const repo = new PatientConsentRepositoryImpl();
    repo
      .getStatus()
      .then((status) => {
        if (isMounted && !status.accepted) {
          setNeedsConsent(true);
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign(`/consent?redirect=${encodeURIComponent(currentPath)}`);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [currentPath, showNav]);

  const handleMobileIndexChanged = (index: number) => {
    const dest = DEFAULT_NAV_DESTINATIONS[index];
    if (dest?.path && onNavigate) {
      onNavigate(dest.path, index);
    }
  };

  const handleDesktopNavigate = (path: string) => {
    const idx = PATH_TO_INDEX[path] ?? 0;
    if (onNavigate) {
      onNavigate(path, idx);
    }
  };

  return (
    <GlassBackdrop highContrast={highContrast} className="flex min-h-screen">
      {/* Sidebar Desktop (>= 1024px) */}
      {showNav ? (
        <div className="lg:block hidden shrink-0">
          <AdaptiveSideNav
            currentPath={currentPath}
            onNavigate={handleDesktopNavigate}
            userEmail={userEmail}
            onLogout={onLogout}
            highContrast={highContrast}
          />
        </div>
      ) : null}

      {/* Kontainer Konten Utama */}
      <div className={`flex-1 flex flex-col min-w-0 ${showNav ? 'lg:pl-64' : ''}`}>
        {/* Header Mobile (< 1024px) */}
        <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-white/80 backdrop-blur-md border-b border-white/80 sticky top-0 z-30">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-navy-800 text-white flex items-center justify-center font-bold text-sm shadow-xs">
              H
            </div>
            <div>
              <span className="block text-xs font-bold text-navy-800 leading-tight">
                HEALTY
              </span>
              {title ? (
                <span className="block text-[11px] font-medium text-text-muted leading-none">
                  {title}
                </span>
              ) : null}
            </div>
          </div>

          <a
            href="/sos"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold"
          >
            <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
            119 SOS
          </a>
        </header>

        {/* Area Utama */}
        <main
          className={`flex-1 w-full max-w-5xl mx-auto p-4 md:p-6 lg:p-8 ${
            showNav ? 'pb-28 lg:pb-8' : ''
          } ${className}`}
        >
          {title ? (
            <div className="hidden lg:block mb-6">
              <h1 className="text-2xl font-extrabold text-navy-800 tracking-tight">
                {title}
              </h1>
            </div>
          ) : null}

          {needsConsent ? (
            <aside
              role="alert"
              aria-label="Peringatan persetujuan privasi pasien"
              className="mb-6 p-4 rounded-2xl bg-amber-50/90 border border-amber-200/90 backdrop-blur-sm shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-900"
            >
              <div className="flex items-center gap-3">
                <div
                  aria-hidden="true"
                  className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 text-amber-800 font-bold text-sm"
                >
                  !
                </div>
                <div className="text-xs sm:text-sm">
                  <p className="font-bold">Persetujuan Privasi Pasien Belum Lengkap</p>
                  <p className="text-amber-800/80 text-[11px] sm:text-xs">
                    Sesuai UU PDP No. 27/2022, persetujuan privasi aktif diperlukan sebelum fitur klinis &amp; AI (Chat, Pindai, Skrining, dsb.) dapat digunakan.
                  </p>
                </div>
              </div>
              <Link
                href={`/consent?redirect=${encodeURIComponent(currentPath)}`}
                className="shrink-0 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition-colors"
              >
                Setujui Sekarang
              </Link>
            </aside>
          ) : null}

          {children}
        </main>

        {/* Dock Bawah Mobile (< 1024px) */}
        {showNav ? (
          <div className="lg:hidden">
            <FloatingNavDock
              currentIndex={currentIndex}
              onIndexChanged={handleMobileIndexChanged}
              highContrast={highContrast}
            />
          </div>
        ) : null}
      </div>
    </GlassBackdrop>
  );
}
