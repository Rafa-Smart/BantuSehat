'use client';

import { useCallback, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { WorkspaceSosContext } from '../workspace/workspace-mobile-tools';
import { AppShellFrame } from './app-shell-frame';
import { AppShellPlaceholder, MobileDockPlaceholder } from './app-shell-placeholder';
import { SosCountdownModal } from '../sos/sos-countdown-modal';
import {
  FloatingNavDock,
} from '../components/floating-nav-dock';
import {
  ADMIN_SIDE_DESTINATIONS,
  AdaptiveSideNav,
  DEFAULT_SIDE_DESTINATIONS,
  DOCTOR_SIDE_DESTINATIONS,
} from './adaptive-side-nav';

import { buildJourneyCarryHref } from '../journey/journey-carry';
import { useActiveJourney } from '../journey/use-active-journey';

import { useIdlePrefetch, useShellPreferences, useShellRole } from './use-shell-session';
import { findActiveDestinationIndex, resolveNavPath } from './active-destination';
import { ShellMain } from './app-shell-sections';

export interface AppShellProps {
  children: ReactNode;
  title?: string;
  description?: string;
  headerAction?: ReactNode;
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
  '/app/pengingat': 5,
  '/app/catatan': 6,
};

export function AppShell({
  children,
  title,
  description,
  headerAction,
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
  const { isNavCollapsed, savedHighContrast, toggleNav } = useShellPreferences();
  const { needsConsent, isDoctorRole, isAdminRole, isPatientRole, isRestrictedRole, isUnauthorizedRoute, isEntryReady, isRoleLoading } = useShellRole(currentPath, showNav, router);
  const [isSosModalOpen, setIsSosModalOpen] = useState(false);
  const navPath = resolveNavPath(currentPath, isDoctorRole);

  const executeNavigation = (path: string, index: number) => {
    if (onNavigate) onNavigate(path, index);
    else router.push(path);
  };

  const navigateToDestination = (path: string, index: number) => {
    const carriesJourney = !isRestrictedRole && activeJourney !== null && path.startsWith('/app/chat');
    executeNavigation(carriesJourney ? buildJourneyCarryHref(path, activeJourney.id) : path, index);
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
    ? DEFAULT_SIDE_DESTINATIONS
    : [];

  useIdlePrefetch(sideDestinations.map((dest) => dest.path), router, showNav && !onNavigate);

  const openSos = useCallback(() => setIsSosModalOpen(true), []);

  const navSubtitle = isAdminRole
    ? 'Panel Admin'
    : isDoctorRole
    ? 'Portal Dokter'
    : isPatientRole
    ? 'Ruang kesehatan Anda'
    : 'Memverifikasi akses…';

  const activeMobileIndex = isRestrictedRole || isPatientRole
    ? findActiveDestinationIndex(mobileDestinations.map((dest) => dest.path), navPath)
    : currentIndex;

  const handleMobileIndexChanged = (index: number) => {
    const dest = mobileDestinations[index];
    if (dest?.path) {
      navigateToDestination(dest.path, index);
    }
  };

  const handleDesktopNavigate = (path: string) => {
    const idx = PATH_TO_INDEX[path] ?? 0;
    navigateToDestination(path, idx);
  };

  return (
    <AppShellFrame
      collapsed={isNavCollapsed}
      highContrast={highContrast || savedHighContrast}
      sidebar={showNav ? (
        <AdaptiveSideNav
          currentPath={navPath}
          onNavigate={handleDesktopNavigate}
          onPrefetch={onNavigate ? undefined : (path) => router.prefetch(path)}
          destinations={sideDestinations}
          subtitle={navSubtitle}
          hidePatientExtras={!isPatientRole}
          userEmail={userEmail}
          onLogout={onLogout}
          highContrast={highContrast || savedHighContrast}
          collapsed={isNavCollapsed}
          loading={isRoleLoading}
          onToggleCollapse={toggleNav}
        />
      ) : null}
      dock={showNav ? (
        mobileDestinations.length > 0 ? (
          <FloatingNavDock
            currentIndex={activeMobileIndex}
            onIndexChanged={handleMobileIndexChanged}
            destinations={mobileDestinations}
            highContrast={highContrast || savedHighContrast}
          />
        ) : <MobileDockPlaceholder />
      ) : null}
    >
      <WorkspaceSosContext.Provider value={showNav && isPatientRole ? openSos : null}>
        <ShellMain
          showNav={showNav}
          className={className}
          title={title}
          description={description}
          headerAction={headerAction}
          currentPath={currentPath}
          needsConsent={needsConsent}
          isPatientRole={isPatientRole}
          isUnauthorizedRoute={isUnauthorizedRoute}
          navSubtitle={navSubtitle}
        >
          {isEntryReady ? children : <AppShellPlaceholder checkingProfile />}
        </ShellMain>
      </WorkspaceSosContext.Provider>

      <SosCountdownModal
        open={isSosModalOpen}
        triggerSource="manual_sos"
        onClose={() => setIsSosModalOpen(false)}
      />
    </AppShellFrame>
  );
}

