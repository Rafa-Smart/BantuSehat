'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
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
import {
  clearCachedMemberRole,
  communityRequest,
  inferPathRoleHint,
  isPathAllowedForRole,
  readCachedMemberRole,
  resolveRoleLandingPath,
  writeCachedMemberRole,
  type CommunityMember,
} from '@/data/community/community-api';
import { ActiveJourneyBanner } from '../journey/active-journey-banner';
import {
  JourneyContextGuardModal,
  buildJourneyCarryHref,
  resolveJourneyTargetLabel,
  shouldPromptJourneyContextGuard,
} from '../journey/journey-context-guard-modal';
import { useActiveJourney } from '../journey/use-active-journey';
import { clearActiveJourney } from '@/data/journey/journey-storage';
import { BrandMark } from '../components/brand-mark';
import { BinoMascot, type BinoPose } from '../components/bino-mascot';
import { PatientConsentRepositoryImpl } from '@/data/patient-consent/patient-consent-repository-impl';
import { readNavCollapsed, writeNavCollapsed } from '@/data/shell/nav-preferences';
import { syncRemindersWithCloud } from '@/data/reminders/reminder-cloud-sync';
import { CONTRAST_CHANGED_EVENT, readHighContrast } from '@/data/shell/contrast-preferences';
import { recordFeatureVisit } from '@/data/notifications/notification-center-store';
import { getMedicalProfile } from '@/data/profile/medical-profile-client';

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
  const useCloneDashboardShell = showNav && currentPath === '/app';
  const pagePose = PAGE_POSE[currentPath] ?? 'happy';
  const [needsConsent, setNeedsConsent] = useState(false);
  const [consentVerified, setConsentVerified] = useState(false);
  const [memberRole, setMemberRole] = useState<CommunityMember['role'] | null>(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [isNavCollapsed, setIsNavCollapsed] = useState(false);
  const [savedHighContrast, setSavedHighContrast] = useState(false);
  const [pendingNavGuard, setPendingNavGuard] = useState<{
    path: string;
    index: number;
  } | null>(null);
  const [isSavingGuardSoap, setIsSavingGuardSoap] = useState(false);
  const [guardSoapError, setGuardSoapError] = useState<string | null>(null);
  const [isSosModalOpen, setIsSosModalOpen] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setSavedHighContrast(readHighContrast()));
    const onContrastChanged = (event: Event) => {
      setSavedHighContrast((event as CustomEvent<boolean>).detail);
    };
    window.addEventListener(CONTRAST_CHANGED_EVENT, onContrastChanged);
    return () => window.removeEventListener(CONTRAST_CHANGED_EVENT, onContrastChanged);
  }, []);

  useEffect(() => {
    const restore = window.setTimeout(() => {
      setIsNavCollapsed(readNavCollapsed());
    }, 0);
    return () => window.clearTimeout(restore);
  }, []);

  useEffect(() => {
    if (!showNav) return;
    let cancelled = false;
    communityRequest<CommunityMember>('/me')
      .then((profile) => {
        if (cancelled) return;
        writeCachedMemberRole(profile.role);
        setMemberRole(profile.role);
        setRoleChecked(true);
      })
      .catch(() => {
        if (cancelled) return;
        clearCachedMemberRole();
        setRoleChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [showNav]);

  const resolvedRole = memberRole ?? readCachedMemberRole() ?? inferPathRoleHint(currentPath);
  const isDoctorRole = resolvedRole === 'doctor' || resolvedRole === 'doctor_applicant';
  const isAdminRole = resolvedRole === 'admin';
  const isPatientRole = resolvedRole === 'patient';
  const isRestrictedRole = isDoctorRole || isAdminRole;
  const isUnauthorizedRoute =
    showNav && resolvedRole !== null && !isPathAllowedForRole(resolvedRole, currentPath);

  useEffect(() => {
    if (!showNav || !roleChecked) return;
    if (!memberRole) {
      if (currentPath.startsWith('/app')) {
        router.replace(`/masuk?redirect=${encodeURIComponent(currentPath)}`);
      }
      return;
    }
    if (!isPathAllowedForRole(memberRole, currentPath)) {
      router.replace(resolveRoleLandingPath(memberRole));
    }
  }, [showNav, roleChecked, memberRole, currentPath, router]);

  useEffect(() => {
    if (memberRole !== 'patient') return;
    recordFeatureVisit(currentPath);
  }, [memberRole, currentPath]);

  useEffect(() => {
    if (memberRole !== 'patient') return;
    const sync = () => { if (document.visibilityState === 'visible') void syncRemindersWithCloud(); };
    const interval = window.setInterval(sync, 60_000);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [memberRole]);

  const toggleNav = () => {
    setIsNavCollapsed((current) => {
      const next = !current;
      writeNavCollapsed(next);
      return next;
    });
  };

  useEffect(() => {
    if (!showNav || typeof window === 'undefined') return;
    if (memberRole !== 'patient') return;
    if (currentPath.startsWith('/consent') || currentPath.startsWith('/sos')) return;

    let isMounted = true;
    const repo = new PatientConsentRepositoryImpl();
    repo
      .getStatus()
      .then((status) => {
        if (!isMounted) return;
        if (!status.accepted) {
          setNeedsConsent(true);
          setConsentVerified(false);
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign(`/consent?redirect=${encodeURIComponent(currentPath)}`);
        } else {
          setConsentVerified(true);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [currentPath, showNav, memberRole]);

  useEffect(() => {
    if (!showNav || typeof window === 'undefined') return;
    if (memberRole !== 'patient' || !consentVerified) return;
    if (
      currentPath.startsWith('/onboarding') ||
      currentPath.startsWith('/settings') ||
      currentPath.startsWith('/sos')
    ) {
      return;
    }

    let isMounted = true;
    getMedicalProfile()
      .then((profile) => {
        if (!isMounted || !profile.needs_onboarding) return;
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign(`/onboarding/profile?redirect=${encodeURIComponent(currentPath)}`);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [consentVerified, currentPath, showNav, memberRole]);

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
      {showNav && !useCloneDashboardShell ? (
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
      <div className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${showNav && !useCloneDashboardShell ? (isNavCollapsed ? 'md:pl-[88px]' : 'md:pl-[224px] xl:pl-64') : ''}`}>
        {/* Header ponsel */}
        <header className={`${useCloneDashboardShell ? 'hidden' : 'md:hidden'} sticky top-0 z-30 px-3 pt-3 pb-2 sm:px-5`}>
          <div className="flex min-h-[60px] items-center justify-between gap-3 rounded-[24px] bg-white/88 px-3.5 shadow-[0_10px_35px_rgba(16,72,86,0.08)] ring-1 ring-white/90 backdrop-blur-xl">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-sky-100 ring-1 ring-white/90">
                <BrandMark className="h-8 w-8" />
              </div>
              <div className="min-w-0">
                <span className="block text-xs font-bold text-navy-800 leading-tight">
                  BantuSehat
                </span>
                {title ? (
                  <span className="block max-w-[38vw] truncate text-[11px] font-medium text-text-muted leading-none">
                    {title}
                  </span>
                ) : null}
              </div>
            </div>

            {isPatientRole ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsSosModalOpen(true)}
                  aria-label="Kirim darurat SOS dengan countdown"
                  className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-rose-50 px-3.5 text-rose-800 ring-1 ring-rose-200/80 text-xs font-bold transition-[background-color,transform] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-rose-100 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-rose-500"
                >
                  <span className="h-2 w-2 rounded-full bg-rose-600" />
                  119 SOS
                </button>
                <Link
                  href="/sos"
                  aria-label="Buka halaman pengaturan darurat SOS"
                  title="Pengaturan & Panduan SOS"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-rose-200/80 bg-white/80 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                >
                  ⚙️
                </Link>
              </div>
            ) : (
              <span className="rounded-full bg-sky-50 px-3 py-1.5 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200/80">
                {navSubtitle}
              </span>
            )}
          </div>
        </header>

        {/* Area Utama */}
        <main
          className={`min-w-0 flex-1 w-full max-w-[1480px] mx-auto p-4 md:px-7 md:py-8 xl:px-12 2xl:px-16 ${
            showNav ? 'pb-40 md:pb-10' : ''
          } ${useCloneDashboardShell ? '!max-w-none !p-0' : ''} ${className}`}
        >
          {title && currentPath !== '/app' && !isRestrictedRole ? (
            <div className="mb-8 hidden items-center justify-between gap-4 rounded-[26px] bg-white/55 px-5 py-3 ring-1 ring-white/90 md:flex">
              <h1 className="text-[clamp(1.5rem,2vw,2rem)] font-bold text-navy-800 tracking-tight">
                {title}
              </h1>
              <div className="flex items-center gap-3 shrink-0">
                <BinoMascot pose={pagePose} className="h-14 w-auto shrink-0" sizes="56px" />
              </div>
            </div>
          ) : null}

          {needsConsent && isPatientRole ? (
            <aside
              role="alert"
              aria-label="Peringatan persetujuan privasi pasien"
              className="mb-6 p-4 rounded-2xl bg-amber-50/90 border border-amber-200/90 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-900"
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

          {isPatientRole ? <ActiveJourneyBanner currentPath={currentPath} /> : null}

          {title && currentPath !== '/app' && !isRestrictedRole ? (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-[22px] bg-white/65 px-4 py-2 ring-1 ring-white/90 md:hidden">
              <span className="min-w-0 truncate text-sm font-bold text-navy-800">{title}</span>
              <BinoMascot pose={pagePose} className="h-11 w-auto shrink-0" sizes="44px" />
            </div>
          ) : null}

          {isUnauthorizedRoute ? (
            <div className="mx-auto max-w-lg rounded-3xl bg-white/90 p-8 text-center shadow-sm ring-1 ring-slate-200/80">
              <p className="text-sm font-bold text-navy-800">
                Halaman ini tidak tersedia untuk peran akun Anda.
              </p>
              <p className="mt-2 text-xs text-text-muted">
                Mengalihkan otomatis ke {navSubtitle}…
              </p>
            </div>
          ) : (
            children
          )}
        </main>

        {/* Dock Bawah Mobile (< 1024px) */}
        {showNav && !useCloneDashboardShell ? (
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

        <JourneyContextGuardModal
          open={Boolean(
            pendingNavGuard &&
              (activeJourney?.screening ||
                activeJourney?.chatConsultationId ||
                activeJourney?.scans.length),
          )}
          journeyTitle={
            activeJourney?.screening?.moduleTitle ??
            (activeJourney?.scans.length
              ? `Pemindaian (${activeJourney.scans.length} temuan)`
              : 'Sesi Konsultasi AI')
          }
          riskLevel={activeJourney?.screening?.riskLevel}
          targetLabel={pendingNavGuard ? resolveJourneyTargetLabel(pendingNavGuard.path) : ''}
          isSavingSoap={isSavingGuardSoap}
          soapError={guardSoapError}
          onSaveToSoapAndExit={async () => {
            if (!pendingNavGuard || isSavingGuardSoap) return;
            setIsSavingGuardSoap(true);
            setGuardSoapError(null);
            try {
              const [{ DefaultSoapClient }, { recordLastSoapDate }] = await Promise.all([
                import('@/data/soap/soap-client'),
                import('@/data/soap/soap-history-client'),
              ]);
              await new DefaultSoapClient().fetchSoapPreview({
                consultation_id: activeJourney?.chatConsultationId,
              });
              recordLastSoapDate();
              const target = pendingNavGuard.path;
              const idx = pendingNavGuard.index;
              clearActiveJourney();
              setPendingNavGuard(null);
              executeNavigation(target, idx);
            } catch (err) {
              setGuardSoapError(
                err instanceof Error
                  ? err.message
                  : 'Gagal menyimpan sesi ke Catatan SOAP.',
              );
            } finally {
              setIsSavingGuardSoap(false);
            }
          }}
          onContinueContext={() => {
            if (!pendingNavGuard || !activeJourney) return;
            const target = buildJourneyCarryHref(pendingNavGuard.path, activeJourney.id);
            const idx = pendingNavGuard.index;
            setGuardSoapError(null);
            setPendingNavGuard(null);
            executeNavigation(target, idx);
          }}
          onStartFresh={() => {
            if (!pendingNavGuard) return;
            const target = pendingNavGuard.path;
            const idx = pendingNavGuard.index;
            clearActiveJourney();
            setGuardSoapError(null);
            setPendingNavGuard(null);
            executeNavigation(target, idx);
          }}
          onCancel={() => {
            setGuardSoapError(null);
            setPendingNavGuard(null);
          }}
        />
        <SosCountdownModal
          open={isSosModalOpen}
          triggerSource="manual_sos"
          onClose={() => setIsSosModalOpen(false)}
        />
      </div>
    </GlassBackdrop>
  );
}
