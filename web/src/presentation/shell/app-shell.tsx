'use client';

import { useCallback, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { WorkspaceSosContext } from '../workspace/workspace-mobile-tools';
import { AppShellFrame } from './app-shell-frame';
import { AppShellPlaceholder, MobileDockPlaceholder } from './app-shell-placeholder';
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

import { useShellPreferences, useShellRole } from './use-shell-session';
import { ShellJourneyGuard, ShellMain } from './app-shell-sections';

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

  const openSos = useCallback(() => setIsSosModalOpen(true), []);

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
    <AppShellFrame
      collapsed={isNavCollapsed}
      highContrast={highContrast || savedHighContrast}
      sidebar={showNav ? (
        <AdaptiveSideNav
          currentPath={currentPath}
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
            twoRows={mobileDestinations.length > 5}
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

      <ShellJourneyGuard pendingNavGuard={pendingNavGuard} activeJourney={activeJourney} isSavingGuardSoap={isSavingGuardSoap} guardSoapError={guardSoapError} setIsSavingGuardSoap={setIsSavingGuardSoap} setGuardSoapError={setGuardSoapError} setPendingNavGuard={setPendingNavGuard} executeNavigation={executeNavigation} />
      <SosCountdownModal
        open={isSosModalOpen}
        triggerSource="manual_sos"
        onClose={() => setIsSosModalOpen(false)}
      />
    </AppShellFrame>
  );
}

