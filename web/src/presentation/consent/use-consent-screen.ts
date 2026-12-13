'use client';

import { useEffect, useState } from 'react';
import { FALLBACK_PATIENT_CONSENT, PatientConsentRepositoryImpl } from '@/composition/consent';
import { signOutPatient, deletePatientAccount } from '@/composition/account';
import { getMedicalProfile } from '@/composition/profile';
import type { PatientConsent } from '@/domain/entities/patient-consent';

interface UseConsentScreenProps {
  initialConsent?: PatientConsent;
  onAccept?: () => Promise<void>;
  onSignOut?: () => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
}

export function useConsentScreen({
  initialConsent = FALLBACK_PATIENT_CONSENT,
  onAccept,
  onSignOut,
  onDeleteAccount,
}: UseConsentScreenProps) {
  const [consent, setConsent] = useState<PatientConsent>(initialConsent);
  const [noticeRead, setNoticeRead] = useState(initialConsent.accepted);
  const [healthDataAccepted, setHealthDataAccepted] = useState(initialConsent.accepted);
  const [aiProcessingAcknowledged, setAiProcessingAcknowledged] = useState(initialConsent.accepted);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');

  const canAccept = noticeRead && healthDataAccepted && aiProcessingAcknowledged;

  useEffect(() => {
    let isMounted = true;
    new PatientConsentRepositoryImpl().getStatus().then((status) => {
      if (!isMounted) return;
      setConsent(status);
      if (status.accepted) { setNoticeRead(true); setHealthDataAccepted(true); setAiProcessingAcknowledged(true); }
    }).catch(() => {});
    return () => { isMounted = false; };
  }, []);

  const navigate = (path: string) => {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (typeof window !== 'undefined') window.location.assign(path);
  };

  const handleAccept = async () => {
    if (!canAccept || isBusy) return;
    setIsBusy(true); setError(null);
    try {
      if (onAccept) { await onAccept(); return; }
      await new PatientConsentRepositoryImpl().accept(consent.noticeVersion);
      if (typeof window !== 'undefined') {
        const target = new URLSearchParams(window.location.search).get('redirect') || '/app';
        const profile = await getMedicalProfile().catch(() => null);
        navigate(profile?.needs_onboarding ? `/onboarding/profile?redirect=${encodeURIComponent(target)}` : target);
      }
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      const rawMessage = err instanceof Error ? err.message : '';
      if (status === 401 || rawMessage.includes('Silakan masuk') || rawMessage.includes('esi')) {
        setError('Sesi login telah berakhir atau belum aktif. Mengalihkan ke halaman masuk...');
        if (typeof window !== 'undefined') {
          setTimeout(() => {
            const redirectParam = encodeURIComponent(window.location.pathname + window.location.search);
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign(`/masuk?redirect=${redirectParam}&notice=${encodeURIComponent('Silakan masuk terlebih dahulu untuk menyimpan persetujuan privasi.')}`);
          }, 1200);
        }
      } else {
        setError(rawMessage || 'Persetujuan belum tersimpan. Fitur kesehatan tetap terkunci; periksa koneksi lalu coba lagi.');
      }
    } finally { setIsBusy(false); }
  };

  const handleSignOut = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      if (onSignOut) { await onSignOut(); }
      else { await signOutPatient(); navigate('/masuk'); }
    } catch { setError('Gagal keluar akun. Coba muat ulang halaman.'); }
    finally { setIsBusy(false); }
  };

  const handleDeletePermanent = async () => {
    if (deleteInput.trim().toUpperCase() !== 'HAPUS AKUN' || isBusy) return;
    setIsBusy(true); setError(null);
    try {
      if (onDeleteAccount) { await onDeleteAccount(); }
      else { await deletePatientAccount(); navigate('/masuk?notice=Akun dan seluruh data rekam medis telah dimusnahkan secara permanen.'); }
    } catch { setError('Penghapusan akun belum berhasil. Coba lagi nanti.'); }
    finally { setIsBusy(false); setShowDeleteModal(false); }
  };

  return {
    consent, noticeRead, setNoticeRead, healthDataAccepted, setHealthDataAccepted,
    aiProcessingAcknowledged, setAiProcessingAcknowledged,
    isBusy, error, canAccept,
    showDeleteModal, setShowDeleteModal, deleteInput, setDeleteInput,
    handleAccept, handleSignOut, handleDeletePermanent,
  };
}
