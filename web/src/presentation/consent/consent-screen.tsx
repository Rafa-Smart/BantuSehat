'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  FALLBACK_PATIENT_CONSENT,
  PatientConsentRepositoryImpl,
} from '@/data/patient-consent/patient-consent-repository-impl';
import { signOutPatient, deletePatientAccount } from '@/data/auth/auth-client';
import { getMedicalProfile } from '@/data/profile/medical-profile-client';
import type { PatientConsent } from '@/domain/entities/patient-consent';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import { AlertTriangleIcon, CheckIcon, SpinnerIcon } from '../components/icons';
import { UiGlyph } from '../components/ui-glyph';

export interface ConsentScreenProps {
  initialConsent?: PatientConsent;
  onAccept?: () => Promise<void>;
  onSignOut?: () => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  className?: string;
}

export function ConsentScreen({
  initialConsent = FALLBACK_PATIENT_CONSENT,
  onAccept,
  onSignOut,
  onDeleteAccount,
  className = '',
}: ConsentScreenProps) {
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
    const repo = new PatientConsentRepositoryImpl();
    repo
      .getStatus()
      .then((status) => {
        if (!isMounted) return;
        setConsent(status);
        if (status.accepted) {
          setNoticeRead(true);
          setHealthDataAccepted(true);
          setAiProcessingAcknowledged(true);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const handleAccept = async () => {
    if (!canAccept || isBusy) return;
    setIsBusy(true);
    setError(null);

    try {
      if (onAccept) {
        await onAccept();
      } else {
        const repo = new PatientConsentRepositoryImpl();
        await repo.accept(consent.noticeVersion);
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const target = params.get('redirect') || '/app';
          const profile = await getMedicalProfile().catch(() => null);
          if (profile?.needs_onboarding) {
            window.location.assign(`/onboarding/profile?redirect=${encodeURIComponent(target)}`);
          } else {
            window.location.assign(target);
          }
        }
      }
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      const rawMessage = err instanceof Error ? err.message : '';
      if (
        status === 401 ||
        rawMessage.includes('Silakan masuk') ||
        rawMessage.includes('Sesi') ||
        rawMessage.includes('sesi')
      ) {
        setError('Sesi login telah berakhir atau belum aktif. Mengalihkan ke halaman masuk...');
        if (typeof window !== 'undefined') {
          setTimeout(() => {
            const redirectParam = encodeURIComponent(window.location.pathname + window.location.search);
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign(
              `/masuk?redirect=${redirectParam}&notice=${encodeURIComponent('Silakan masuk terlebih dahulu untuk menyimpan persetujuan privasi.')}`,
            );
          }, 1200);
        }
      } else {
        setError(
          rawMessage ||
            'Persetujuan belum tersimpan. Fitur kesehatan tetap terkunci; periksa koneksi lalu coba lagi.',
        );
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      if (onSignOut) {
        await onSignOut();
      } else {
        await signOutPatient();
        if (typeof window !== 'undefined') {
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = '/masuk';
        }
      }
    } catch {
      setError('Gagal keluar akun. Coba muat ulang halaman.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeletePermanent = async () => {
    if (deleteInput.trim().toUpperCase() !== 'HAPUS AKUN' || isBusy) return;
    setIsBusy(true);
    setError(null);
    try {
      if (onDeleteAccount) {
        await onDeleteAccount();
      } else {
        await deletePatientAccount();
        if (typeof window !== 'undefined') {
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = '/masuk?notice=Akun dan seluruh data rekam medis telah dimusnahkan secara permanen.';
        }
      }
    } catch {
      setError('Penghapusan akun belum berhasil. Coba lagi nanti.');
    } finally {
      setIsBusy(false);
      setShowDeleteModal(false);
    }
  };

  return (
    <div className={`w-full max-w-2xl mx-auto space-y-6 animate-slide-in-right ${className}`}>
      {/* Header Kartu */}
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-navy-700 to-navy-800 text-white font-black text-2xl flex items-center justify-center mx-auto shadow-md">
          <UiGlyph name="shield" size={26} />
        </div>
        <p className="text-xs font-bold tracking-widest text-sky-700 uppercase">
          PERLINDUNGAN DATA PRIBADI
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-800 tracking-tight">
          Pemberitahuan &amp; Persetujuan Privasi
        </h1>
        <div className="flex items-center justify-center gap-2 pt-1">
          <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full border border-slate-200">
            {`Versi: ${consent.noticeVersion}`}
          </span>
          {consent.accepted ? (
            <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1">
              <CheckIcon size={12} />
              <span>Persetujuan Aktif</span>
            </span>
          ) : (
            <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full border border-amber-300">
              Menunggu Persetujuan
            </span>
          )}
        </div>
      </div>

      {/* Error Alert */}
      {error ? (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-800 leading-relaxed font-semibold flex items-start gap-2 text-left"
        >
          <span className="shrink-0 font-bold">⚠️</span>
          <span>{error}</span>
        </div>
      ) : null}

      {/* Scrollable Container 5 Pasal Pemberitahuan */}
      <FrostedGlassCard padding="p-5 sm:p-6" className="text-left space-y-5">
        <div className="max-h-72 overflow-y-auto space-y-4 pr-2 text-xs leading-relaxed text-text-body divide-y divide-slate-100">
          {consent.noticeSections.map((sec, idx) => (
            <div key={idx} className={idx > 0 ? 'pt-3.5 space-y-1' : 'space-y-1'}>
              <h2 className="font-bold text-sm text-navy-800 flex items-center gap-1.5">
                <span className="text-sky-600 font-extrabold">{idx + 1}.</span>
                <span>{sec.heading}</span>
              </h2>
              <p className="text-text-body font-normal">{sec.body}</p>
            </div>
          ))}
        </div>

        {/* 3 Mandatory Checkboxes */}
        <div className="pt-4 border-t border-slate-200/80 space-y-3">
          <label className="flex items-start gap-3 cursor-pointer group">
            <input
              type="checkbox"
              checked={noticeRead}
              disabled={isBusy}
              onChange={(e) => setNoticeRead(e.target.checked)}
              className="w-4 h-4 rounded mt-0.5 text-sky-600 focus:ring-sky-500 cursor-pointer"
            />
            <span className="text-xs font-semibold text-text-main group-hover:text-navy-800 leading-snug">
              Saya telah membaca dan memahami seluruh pemberitahuan privasi di atas.
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer group">
            <input
              type="checkbox"
              checked={healthDataAccepted}
              disabled={isBusy}
              onChange={(e) => setHealthDataAccepted(e.target.checked)}
              className="w-4 h-4 rounded mt-0.5 text-sky-600 focus:ring-sky-500 cursor-pointer"
            />
            <span className="text-xs font-semibold text-text-main group-hover:text-navy-800 leading-snug">
              Saya menyetujui pemrosesan data kesehatan (keluhan, hasil lab, foto medis) semata-mata untuk layanan klinis BantuSehat.
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer group">
            <input
              type="checkbox"
              checked={aiProcessingAcknowledged}
              disabled={isBusy}
              onChange={(e) => setAiProcessingAcknowledged(e.target.checked)}
              className="w-4 h-4 rounded mt-0.5 text-sky-600 focus:ring-sky-500 cursor-pointer"
            />
            <span className="text-xs font-semibold text-text-main group-hover:text-navy-800 leading-snug">
              Saya memahami bahwa AI berfungsi sebagai Clinical Decision Support System (CDSS) dan bukan pengganti diagnosis dokter.
            </span>
          </label>
        </div>

        {/* Action Buttons */}
        <div className="pt-4 border-t border-slate-200/80 space-y-3">
          <button
            type="button"
            disabled={!canAccept || isBusy}
            onClick={handleAccept}
            className="w-full py-3.5 px-4 rounded-xl bg-navy-800 hover:bg-navy-900 active:scale-[0.98] text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isBusy ? (
              <>
                <SpinnerIcon size={18} />
                <span>Memproses...</span>
              </>
            ) : consent.accepted ? (
              <span>Lanjutkan ke Aplikasi</span>
            ) : (
              <span>Setujui &amp; Lanjutkan</span>
            )}
          </button>


          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleSignOut}
              className="px-4 py-2 rounded-xl text-xs font-bold text-text-muted hover:text-navy-800 hover:bg-slate-100 transition-all cursor-pointer"
            >
              Keluar Akun
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setShowDeleteModal(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 transition-all cursor-pointer"
            >
              Hapus Akun &amp; Data Permanen
            </button>
          </div>
        </div>
      </FrostedGlassCard>

      {/* Shortcut Darurat SOS 119 */}
      <div className="text-center pt-2">
        <Link
          href="/sos"
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-rose-600 hover:text-rose-700 hover:underline"
        >
          <UiGlyph name="emergency" size={16} />
          <span>Darurat Medis? Panggil 119</span>
        </Link>
      </div>

      {/* Modal Hapus Akun Permanen */}
      {showDeleteModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl space-y-4 text-left">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangleIcon size={20} />
              <h2 id="delete-dialog-title" className="text-base font-extrabold text-navy-800">
                Hapus Akun dan Data Permanen?
              </h2>
            </div>
            <p className="text-xs text-text-body leading-relaxed font-normal">
              Seluruh riwayat rekam medis SOAP, foto scan laboratorium/kulit, dan kredensial akun
              akan dimusnahkan secara permanen. Tindakan ini <strong>tidak dapat dibatalkan</strong>.
            </p>
            <div className="space-y-1.5 pt-1">
              <label
                htmlFor="delete-confirm-input"
                className="block text-xs font-bold text-text-main"
              >
                Ketik <strong className="text-rose-600 font-black">HAPUS AKUN</strong> untuk konfirmasi:
              </label>
              <input
                id="delete-confirm-input"
                type="text"
                value={deleteInput}
                onChange={(e) => setDeleteInput(e.target.value)}
                placeholder="HAPUS AKUN"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 font-bold uppercase"
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeleteInput('');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-text-body hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteInput.trim().toUpperCase() !== 'HAPUS AKUN' || isBusy}
                onClick={handleDeletePermanent}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
              >
                Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
