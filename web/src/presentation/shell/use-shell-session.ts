'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearCachedMemberRole, communityRequest, inferPathRoleHint, isPathAllowedForRole, readCachedMemberRole, resolveRoleLandingPath, writeCachedMemberRole, type CommunityMember } from '@/composition/community';
import { clearDoctorIntent, readDoctorIntent } from '@/composition/doctor-intent';
import { resolveEffectiveRole } from '@/domain/community/doctor-intent';
import { PatientConsentRepositoryImpl } from '@/composition/consent';
import { CONTRAST_CHANGED_EVENT, readHighContrast, readNavCollapsed, writeNavCollapsed } from '@/composition/shell';
import { syncRemindersWithCloud } from '@/composition/reminders';
import { recordFeatureVisit } from '@/composition/notifications';
import { getMedicalProfile } from '@/composition/profile';

/** Preferensi tampilan shell: kontras tinggi tersimpan dan navigasi terlipat. */
export function useShellPreferences() {
  const [isNavCollapsed, setIsNavCollapsed] = useState(false);
  const [savedHighContrast, setSavedHighContrast] = useState(false);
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

  const toggleNav = () => {
    setIsNavCollapsed((current) => {
      const next = !current;
      writeNavCollapsed(next);
      return next;
    });
  };
  return { isNavCollapsed, savedHighContrast, toggleNav };
}

/** Peran anggota (/me), pengalihan rute, kunjungan fitur, sinkron pengingat, persetujuan, dan onboarding profil. */
export function useShellRole(currentPath: string, showNav: boolean, router: ReturnType<typeof useRouter>) {
  const [needsConsent, setNeedsConsent] = useState(false);
  const [consentVerified, setConsentVerified] = useState(false);
  const [memberRole, setMemberRole] = useState<CommunityMember['role'] | null>(null);
  const [cachedRole, setCachedRole] = useState<CommunityMember['role'] | null>(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [entryReady, setEntryReady] = useState(!showNav);

  useEffect(() => {
    if (!showNav) return;
    // Storage hanya tersedia di browser. Membacanya saat render pertama
    // membuat HTML server dan render hydration memilih menu yang berbeda.
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        setCachedRole(resolveEffectiveRole(readCachedMemberRole(), readDoctorIntent()));
      }
    });
    return () => { cancelled = true; };
  }, [showNav]);

  useEffect(() => {
    if (!showNav) return;
    let cancelled = false;
    communityRequest<CommunityMember>('/me')
      .then((profile) => {
        if (cancelled) return;
        // Niat dokter hanya berlaku sampai server menetapkan peran selain pasien.
        if (profile.role !== 'patient') clearDoctorIntent();
        const role = resolveEffectiveRole(profile.role, readDoctorIntent()) ?? profile.role;
        writeCachedMemberRole(role);
        setMemberRole(role);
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

  const resolvedRole = memberRole ?? cachedRole ?? inferPathRoleHint(currentPath);
  const isDoctorRole = resolvedRole === 'doctor' || resolvedRole === 'doctor_applicant';
  const isAdminRole = resolvedRole === 'admin';
  const isPatientRole = resolvedRole === 'patient';
  const isRestrictedRole = isDoctorRole || isAdminRole;
  const isUnauthorizedRoute =
    showNav && resolvedRole !== null && !isPathAllowedForRole(resolvedRole, currentPath);

  useEffect(() => {
    if (roleChecked && memberRole && memberRole !== 'patient') {
      queueMicrotask(() => setEntryReady(true));
    }
  }, [roleChecked, memberRole]);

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
      .catch(() => { if (isMounted) setEntryReady(true); });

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
      queueMicrotask(() => setEntryReady(true));
      return;
    }

    let isMounted = true;
    getMedicalProfile()
      .then((profile) => {
        if (!isMounted) return;
        if (!profile.needs_onboarding) { setEntryReady(true); return; }
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign(`/onboarding/profile?redirect=${encodeURIComponent(currentPath)}`);
      })
      .catch(() => { if (isMounted) setEntryReady(true); });

    return () => {
      isMounted = false;
    };
  }, [consentVerified, currentPath, showNav, memberRole]);

  return { needsConsent, isDoctorRole, isAdminRole, isPatientRole, isRestrictedRole, isUnauthorizedRoute, isEntryReady: entryReady, isRoleLoading: showNav && !roleChecked && resolvedRole === null };
}
