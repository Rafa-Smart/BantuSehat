'use client';

import { useState } from 'react';
import type {
  ClinicalQuickSheetBundle,
  HandshakeClaimResult,
  PrescriptionItem,
} from '@/domain/entities/handshake';
import {
  ClaimDoctorHandshakeUseCase,
  CompleteDoctorHandshakeUseCase,
} from '@/domain/usecases/handshake-usecases';
import { HandshakeRepositoryImpl } from '@/data/handshake/handshake-repository-impl';
import { PinVerificationCard } from './pin-verification-card';
import { ClinicalQuickSheet } from './clinical-quick-sheet';
import { PrescriptionFormModal } from './prescription-form-modal';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import { LockedFeatureTrigger } from '../components/locked-feature-trigger';
import { BinoMascot } from '../components/bino-mascot';
import { BrandMark } from '../components/brand-mark';
import { UiGlyph } from '../components/ui-glyph';
import Link from 'next/link';

export interface HandshakeReviewScreenProps {
  initialSessionId?: string;
  initialPin?: string;
  claimUseCase?: ClaimDoctorHandshakeUseCase;
  completeUseCase?: CompleteDoctorHandshakeUseCase;
}

export function HandshakeReviewScreen({
  initialSessionId = '',
  initialPin = '',
  claimUseCase,
  completeUseCase,
}: HandshakeReviewScreenProps) {
  const repository = new HandshakeRepositoryImpl();
  const effectiveClaimUseCase = claimUseCase ?? new ClaimDoctorHandshakeUseCase(repository);
  const effectiveCompleteUseCase = completeUseCase ?? new CompleteDoctorHandshakeUseCase(repository);

  const [step, setStep] = useState<'pin_entry' | 'reviewing' | 'completed'>('pin_entry');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Active Session State
  const [handshakeId, setHandshakeId] = useState<string>(initialSessionId);
  const [sessionToken, setSessionToken] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<string>('');
  const [soapBundle, setSoapBundle] = useState<ClinicalQuickSheetBundle | null>(null);

  // Prescription Modal State
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);
  const [isSubmittingPrescription, setIsSubmittingPrescription] = useState(false);
  const [authorizedMedications, setAuthorizedMedications] = useState<PrescriptionItem[]>([]);

  const handleVerifyPin = async (id: string, pin: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result: HandshakeClaimResult = await effectiveClaimUseCase.execute(id, pin);
      setHandshakeId(result.handshakeId);
      setSessionToken(result.sessionToken);
      setSoapBundle(result.soapBundle);
      setExpiresAt(result.expiresAt);
      if (typeof window !== 'undefined' && window.location.search) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      setStep('reviewing');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Terjadi kesalahan saat verifikasi PIN.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAuthorizePrescriptions = async (prescriptions: PrescriptionItem[], notes: string) => {
    setIsSubmittingPrescription(true);
    setErrorMessage(null);
    try {
      await effectiveCompleteUseCase.execute(handshakeId, sessionToken, prescriptions, notes);
      setAuthorizedMedications(prescriptions);
      setIsPrescriptionModalOpen(false);
      setStep('completed');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mengesahkan resep dokter.');
    } finally {
      setIsSubmittingPrescription(false);
    }
  };

  const handleResetForNextPatient = () => {
    setStep('pin_entry');
    setHandshakeId('');
    setSessionToken('');
    setSoapBundle(null);
    setExpiresAt('');
    setErrorMessage(null);
    setAuthorizedMedications([]);
  };

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-[linear-gradient(145deg,#f4f9fc_0%,#e8f3f9_50%,#f7fafc_100%)] px-4 pb-14 pt-4 text-navy-900 sm:px-7 sm:pt-6 lg:px-10">
      <div aria-hidden className="pointer-events-none absolute -right-32 top-28 h-[420px] w-[420px] rounded-full bg-sky-200/35 blur-[100px]" />
      <header className="relative z-10 mx-auto flex max-w-[1180px] items-center justify-between gap-4 rounded-[26px] bg-white/80 px-4 py-3 ring-1 ring-white/90 shadow-[0_18px_50px_rgba(24,83,108,0.08)] backdrop-blur-xl sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="BantuSehat, kembali ke beranda">
          <BrandMark className="h-11 w-11 ring-1 ring-sky-100" />
          <span className="min-w-0"><strong className="block truncate text-base font-bold tracking-[-0.05em]">BantuSehat</strong><span className="block text-[11px] font-medium text-text-muted">Portal dokter</span></span>
        </Link>
        <span aria-label="Akses sesi terbatas" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-sky-100/80 px-3 py-2 text-[11px] font-bold text-navy-800 ring-1 ring-white/85"><UiGlyph name="lock" size={14} /><span className="max-[360px]:hidden">Akses sesi terbatas</span></span>
      </header>

      <main className="relative z-10 mx-auto max-w-[1180px]">
        {step === 'pin_entry' && (
          <div className="grid gap-8 py-10 lg:min-h-[calc(100dvh-122px)] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center lg:gap-16 lg:py-12">
            <div className="max-w-xl">
              <span className="inline-flex items-center rounded-full bg-white/75 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-sky-700 ring-1 ring-white">Pemeriksaan bersama pasien</span>
              <h1 className="mt-5 text-[clamp(2.4rem,4.4vw,4.4rem)] font-bold leading-[1.05] tracking-[-0.06em]">Lihat yang pasien pilih untuk dibagikan<span className="text-sky-600">.</span></h1>
              <p className="mt-5 max-w-lg text-sm leading-[1.7] text-text-body sm:text-base">Masukkan ID sesi dan PIN dari ponsel pasien. Ringkasan pemeriksaan akan terbuka untuk ditinjau bersama selama sesi masih aktif.</p>
              <div className="mt-8 hidden gap-3 lg:grid">
                {[
                  ['01', 'Minta ID sesi dan PIN dari pasien'],
                  ['02', 'Tinjau ringkasan klinis bersama'],
                  ['03', 'Sahkan keputusan dan resep Anda'],
                ].map(([number, label]) => <div key={number} className="flex items-center gap-4 border-t border-sky-200/90 py-3"><span className="text-xs font-bold text-sky-700">{number}</span><span className="text-sm font-medium text-navy-800">{label}</span></div>)}
              </div>
              <div className="relative mt-5 hidden min-h-[165px] items-center overflow-hidden rounded-[30px] bg-sky-100/70 p-6 ring-1 ring-white/90 lg:flex">
                <p className="max-w-[16ch] text-lg font-bold leading-snug tracking-[-0.035em] text-navy-800">Data pasien tetap dalam kendali pasien.</p>
                <BinoMascot pose="doctor" className="absolute bottom-0 right-8 h-[155px] w-auto" sizes="155px" />
              </div>
            </div>
            <div className="space-y-4">
              <PinVerificationCard initialSessionId={initialSessionId} initialPin={initialPin} isLoading={isLoading} errorMessage={errorMessage} onVerify={handleVerifyPin} />
              <LockedFeatureTrigger
                title="Scan QR Kamera Langsung (Native)"
                buttonLabel="Scan QR Kamera"
                description="Pemindaian kamera QR langsung untuk menerima lembar SOAP pasien di Portal Dokter tersedia secara native di aplikasi Flutter BantuSehat."
                highlights={[
                  'Kamera scanner cepat via mobile_scanner',
                  'Di Web, masukkan ID Sesi & PIN 4-digit di atas atau buka tautan share',
                ]}
              />
            </div>
          </div>
        )}

        {step === 'reviewing' && soapBundle && (
          <div className="py-8 lg:py-10">
            <ClinicalQuickSheet handshakeId={handshakeId} bundle={soapBundle} expiresAt={expiresAt} onOpenPrescriptionModal={() => setIsPrescriptionModalOpen(true)} />
            <PrescriptionFormModal isOpen={isPrescriptionModalOpen} isSubmitting={isSubmittingPrescription} onClose={() => setIsPrescriptionModalOpen(false)} onSubmit={handleAuthorizePrescriptions} />
          </div>
        )}

        {step === 'completed' && (
          <div className="mx-auto max-w-xl py-16 sm:py-24">
            <FrostedGlassCard radius={30} padding="p-8 sm:p-10" className="bg-white/85 text-center ring-1 ring-white/90">
              <BinoMascot pose="check" className="mx-auto h-36 w-auto" sizes="144px" />
              <span className="mt-4 inline-flex rounded-full bg-sky-100 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-sky-700">Sesi selesai</span>
              <h2 className="mt-4 text-2xl font-bold tracking-[-0.045em] text-navy-900">Pemeriksaan telah disahkan.</h2>
              <p className="mt-3 text-sm leading-relaxed text-text-body">Lembar SOAP ditutup dan akses sesi berakhir. {authorizedMedications.length > 0 && `${authorizedMedications.length} obat resep telah dikirim untuk pengingat pasien.`}</p>
              <button onClick={handleResetForNextPatient} className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-navy-900 px-6 text-sm font-bold text-white transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 active:scale-[0.98]">Periksa pasien berikutnya</button>
            </FrostedGlassCard>
          </div>
        )}
      </main>
    </div>
  );
}
