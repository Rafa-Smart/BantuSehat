'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearCachedMemberRole, inferPathRoleHint, isPathAllowedForRole, readCachedMemberRole, resolveRoleLandingPath, writeCachedMemberRole, type CommunityMember } from '@/composition/community';
import { clearDoctorIntent, readDoctorIntent } from '@/composition/doctor-intent';
import { resolveEffectiveRole } from '@/domain/community/doctor-intent';
import { claimReminderSync, CONTRAST_CHANGED_EVENT, loadSessionGate, readHighContrast, readNavCollapsed, readSessionGate, SessionGateUnauthenticated, writeNavCollapsed, type SessionGate } from '@/composition/shell';
import { syncRemindersWithCloud } from '@/composition/reminders';
import { recordFeatureVisit } from '@/composition/notifications';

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

const CONSENT_EXEMPT = ['/consent', '/sos'];
const ONBOARDING_EXEMPT = ['/onboarding', '/settings', '/sos'];
const REMINDER_SYNC_MIN_GAP_MS = 60_000;

const startsWithAny = (path: string, prefixes: string[]) => prefixes.some((prefix) => path.startsWith(prefix));

type GateOutcome = { kind: 'ready' } | { kind: 'redirect'; to: string } | { kind: 'wait' };

/** Keputusan gerbang pasien. Pengalihan hanya dari data segar; cache hanya boleh meloloskan. */
function patientGateOutcome(gate: SessionGate, path: string, fresh: boolean): GateOutcome {
  if (startsWithAny(path, CONSENT_EXEMPT)) return { kind: 'ready' };
  if (gate.consentAccepted === false) {
    return fresh ? { kind: 'redirect', to: `/consent?redirect=${encodeURIComponent(path)}` } : { kind: 'wait' };
  }
  if (gate.consentAccepted === null || startsWithAny(path, ONBOARDING_EXEMPT)) return { kind: 'ready' };
  if (gate.needsOnboarding === true) {
    return fresh ? { kind: 'redirect', to: `/onboarding/profile?redirect=${encodeURIComponent(path)}` } : { kind: 'wait' };
  }
  return { kind: 'ready' };
}

/** Peran anggota, pengalihan rute, kunjungan fitur, sinkron pengingat, persetujuan, dan onboarding profil. */
export function useShellRole(currentPath: string, showNav: boolean, router: ReturnType<typeof useRouter>) {
  const [needsConsent, setNeedsConsent] = useState(false);
  const [memberRole, setMemberRole] = useState<CommunityMember['role'] | null>(null);
  const [cachedRole, setCachedRole] = useState<CommunityMember['role'] | null>(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [entryReady, setEntryReady] = useState(!showNav);

  useEffect(() => {
    if (!showNav) return;
    let cancelled = false;

    const apply = (gate: SessionGate, fresh: boolean) => {
      if (cancelled) return;
      // Niat dokter hanya berlaku sampai server menetapkan peran selain pasien.
      if (fresh && gate.role !== 'patient') clearDoctorIntent();
      const role = resolveEffectiveRole(gate.role, readDoctorIntent()) ?? gate.role;
      if (fresh) writeCachedMemberRole(role);
      setMemberRole(role);
      setRoleChecked(true);
      if (role !== 'patient') { setEntryReady(true); return; }
      const outcome = patientGateOutcome(gate, currentPath, fresh);
      if (outcome.kind === 'ready') setEntryReady(true);
      if (outcome.kind === 'redirect') {
        setNeedsConsent(outcome.to.startsWith('/consent'));
        window.location.assign(outcome.to);
      }
    };

    // Storage hanya tersedia di browser: dibaca setelah hydration agar HTML server dan klien sama.
    queueMicrotask(() => {
      if (cancelled) return;
      setCachedRole(resolveEffectiveRole(readCachedMemberRole(), readDoctorIntent()));
      const cached = readSessionGate();
      if (cached) apply(cached, false);
    });

    loadSessionGate()
      .then((gate) => apply(gate, true))
      .catch((error: unknown) => {
        if (cancelled) return;
        // Gangguan jaringan sementara tidak mengeluarkan pengguna yang sudah lolos gerbang.
        if (!(error instanceof SessionGateUnauthenticated) && readSessionGate()) return;
        clearCachedMemberRole();
        setMemberRole(null);
        setRoleChecked(true);
      });
    return () => { cancelled = true; };
  }, [showNav, currentPath]);

  const resolvedRole = memberRole ?? cachedRole ?? inferPathRoleHint(currentPath);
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
    const sync = () => {
      if (document.visibilityState !== 'visible') return;
      // Sedikit di bawah jeda interval agar detak 60 detik tidak terlewat karena jitter timer.
      if (!claimReminderSync(REMINDER_SYNC_MIN_GAP_MS - 1_000)) return;
      void syncRemindersWithCloud();
    };
    const interval = window.setInterval(sync, REMINDER_SYNC_MIN_GAP_MS);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [memberRole]);

  return { needsConsent, isDoctorRole, isAdminRole, isPatientRole, isRestrictedRole, isUnauthorizedRoute, isEntryReady: entryReady, isRoleLoading: showNav && !roleChecked && resolvedRole === null };
}


/**
 * Prefetch semua tujuan navigasi saat browser senggang: pindah halaman (termasuk lewat dock seluler,
 * yang tidak punya hover) tinggal memakai potongan kode yang sudah terunduh. Di mode dev Next menonaktifkan prefetch.
 */
export function useIdlePrefetch(paths: readonly string[], router: ReturnType<typeof useRouter>, enabled: boolean) {
  const key = paths.join('|');
  useEffect(() => {
    if (!enabled || key === '') return;
    const run = () => key.split('|').forEach((path) => router.prefetch(path));
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(run, { timeout: 2_500 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = window.setTimeout(run, 800);
    return () => window.clearTimeout(timer);
  }, [key, enabled, router]);
}
