'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { GlassBackdrop } from '../components/glass-backdrop';
import { SosCountdownModal } from '../sos/sos-countdown-modal';
import {
  DEFAULT_NAV_DESTINATIONS,
  FloatingNavDock,
} from '../components/floating-nav-dock';
import {
  ADMIN_SIDE_DESTINATIONS,
  AdaptiveSideNav,
  DEFAULT_SIDE_DESTINATIONS,
  DOCTOR_SIDE_DESTINATIONS,
} from './adaptive-side-nav';

import { shouldPromptJourneyContextGuard } from '../journey/journey-context-guard-modal';
import { useActiveJourney } from '../journey/use-active-journey';

import { type BinoPose } from '../components/bino-mascot';

import { useShellPreferences, useShellRole } from './use-shell-session';
import { ShellJourneyGuard, ShellMain, ShellMobileHeader } from './app-shell-sections';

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
  '/app/chats': 2,
  '/app/pindai': 3,
  '/app/scan': 3,
  '/app/radar': 4,
  '/app/catatan': 5,
  '/app/pengingat': 0,
};

const PAGE_POSE: Record<string, BinoPose> = {
  '/app/chat': 'chat', '/app/chats': 'chat', '/app/pindai': 'lab', '/app/scan': 'lab',
  '/app/radar': 'search', '/app/catatan': 'clipboard',
  '/app/pengingat': 'check', '/app/skrining': 'doctor',
  '/app/pengaturan': 'smile',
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
  const router = useRouter();
  const activeJourney = useActiveJourney();
  const currentIndex = PATH_TO_INDEX[currentPath] ?? 0;
  const pagePose = PAGE_POSE[currentPath] ?? 'happy';
  const { isNavCollapsed, savedHighContrast, toggleNav } = useShellPreferences();
  const { needsConsent, isDoctorRole, isAdminRole, isPatientRole, isRestrictedRole, isUnauthorizedRoute } = useShellRole(currentPath, showNav, router);
  const [pendingNavGuard, setPendingNavGuard] = useState<{
    path: string;
    index: number;
  } | null>(null);
  const [isSavingGuardSoap, setIsSavingGuardSoap] = useState(false);
  const [guardSoapError, setGuardSoapError] = useState<string | null>(null);
  const [isSosModalOpen, setIsSosModalOpen] = useState(false);

  const executeNavigation = (path: string, index: number) => {
    if (onNavigate) onNavigate(path, index);
    else router.push(path);
  };

  const navigateWithGuard = (path: string, index: number) => {
    if (!isRestrictedRole && shouldPromptJourneyContextGuard(currentPath, path, activeJourney)) {
      setPendingNavGuard({ path, index });
      return;
    }
    executeNavigation(path, index);
  };

  const sideDestinations = isAdminRole
    ? ADMIN_SIDE_DESTINATIONS
    : isDoctorRole
    ? DOCTOR_SIDE_DESTINATIONS
    : isPatientRole
    ? DEFAULT_SIDE_DESTINATIONS
    : [];

  const mobileDestinations = isAdminRole
    ? ADMIN_SIDE_DESTINATIONS
    : isDoctorRole
    ? DOCTOR_SIDE_DESTINATIONS
    : isPatientRole
    ? DEFAULT_NAV_DESTINATIONS
    : [];

  const navSubtitle = isAdminRole
    ? 'Panel Admin'
    : isDoctorRole
    ? 'Portal Dokter'
    : isPatientRole
    ? 'Ruang kesehatan Anda'
    : 'Memverifikasi akses…';

  const activeMobileIndex = isRestrictedRole
    ? Math.max(
        0,
        mobileDestinations.findIndex(
          (dest) => dest.path === currentPath || (dest.path && currentPath.startsWith(`${dest.path}/`)),
        ),
      )
    : currentIndex;

  const handleMobileIndexChanged = (index: number) => {
    const dest = mobileDestinations[index];
    if (dest?.path) {
      navigateWithGuard(dest.path, index);
    }
  };

  const handleDesktopNavigate = (path: string) => {
    const idx = PATH_TO_INDEX[path] ?? 0;
    navigateWithGuard(path, idx);
  };

  return (
    <GlassBackdrop highContrast={highContrast || savedHighContrast} className="flex min-h-dvh">
      {/* Sidebar Desktop (>= 1024px) */}
      {showNav ? (
        <div className="md:block hidden shrink-0">
          <AdaptiveSideNav
            currentPath={currentPath}
            onNavigate={handleDesktopNavigate}
            destinations={sideDestinations}
            subtitle={navSubtitle}
            hidePatientExtras={!isPatientRole}
            userEmail={userEmail}
            onLogout={onLogout}
            highContrast={highContrast || savedHighContrast}
            collapsed={isNavCollapsed}
            onToggleCollapse={toggleNav}
          />
        </div>
      ) : null}

      {/* Kontainer Konten Utama */}
      <div className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${showNav ? (isNavCollapsed ? 'md:pl-[88px]' : 'md:pl-[224px] xl:pl-64') : ''}`}>
        {/* Header ponsel */}
        <ShellMobileHeader title={title} isPatientRole={isPatientRole} setIsSosModalOpen={setIsSosModalOpen} navSubtitle={navSubtitle} />

        {/* Area Utama */}
        <ShellMain
          showNav={showNav}
          className={className}
          title={title}
          currentPath={currentPath}
          isRestrictedRole={isRestrictedRole}
          pagePose={pagePose}
          needsConsent={needsConsent}
          isPatientRole={isPatientRole}
          isUnauthorizedRoute={isUnauthorizedRoute}
          navSubtitle={navSubtitle}
        >
          {children}
        </ShellMain>

        {/* Dock Bawah Mobile (< 1024px) */}
        {showNav ? (
          <div className="md:hidden">
            <FloatingNavDock
              currentIndex={activeMobileIndex}
              onIndexChanged={handleMobileIndexChanged}
              destinations={mobileDestinations}
              twoRows={mobileDestinations.length > 5}
              highContrast={highContrast || savedHighContrast}
            />
          </div>
        ) : null}

        <ShellJourneyGuard pendingNavGuard={pendingNavGuard} activeJourney={activeJourney} isSavingGuardSoap={isSavingGuardSoap} guardSoapError={guardSoapError} setIsSavingGuardSoap={setIsSavingGuardSoap} setGuardSoapError={setGuardSoapError} setPendingNavGuard={setPendingNavGuard} executeNavigation={executeNavigation} />
        <SosCountdownModal
          open={isSosModalOpen}
          triggerSource="manual_sos"
          onClose={() => setIsSosModalOpen(false)}
        />
      </div>
    </GlassBackdrop>
  );
}

