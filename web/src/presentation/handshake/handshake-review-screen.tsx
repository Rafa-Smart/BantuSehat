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
import { HandshakeRepositoryImpl } from '@/composition/handshake';
import { PinVerificationCard } from './pin-verification-card';
import { ClinicalQuickSheet } from './clinical-quick-sheet';
import { PrescriptionFormModal } from './prescription-form-modal';
import { WorkspacePublicFrame } from '../workspace/workspace-public-frame';
import { WorkspacePageHeader } from '../workspace/workspace-page-header';
import { WebQrScannerCard } from './web-qr-scanner-card';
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
    <div className="min-h-dvh bg-canvas-bg text-navy-900">
      <WorkspacePublicFrame>
        <div className="flex items-center justify-between gap-2">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-bold text-navy-900" aria-label="BantuSehat, kembali ke beranda">
            <BrandMark className="size-9 shrink-0" /> BantuSehat
          </Link>
          <span className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-navy-800">
            <UiGlyph name="lock" size={14} /> Akses sesi terbatas
          </span>
        </div>
        <WorkspacePageHeader
          title="Portal Pemeriksaan Dokter"
          description={step === 'pin_entry' ? 'Masukkan ID sesi dan PIN dari pasien atau pindai kode QR untuk meninjau ringkasan bersama.' : undefined}
        />

        {step === 'pin_entry' && (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)]">
            <PinVerificationCard
              initialSessionId={initialSessionId}
              initialPin={initialPin}
              isLoading={isLoading}
              errorMessage={errorMessage}
              onVerify={handleVerifyPin}
            />
            <WebQrScannerCard
              disabled={isLoading}
              onDetected={(sessionId, pin) => {
                void handleVerifyPin(sessionId, pin);
              }}
            />
          </div>
        )}

        {step === 'reviewing' && soapBundle && (
          <div className="space-y-4">
            <ClinicalQuickSheet handshakeId={handshakeId} bundle={soapBundle} expiresAt={expiresAt} onOpenPrescriptionModal={() => setIsPrescriptionModalOpen(true)} />
            <PrescriptionFormModal isOpen={isPrescriptionModalOpen} isSubmitting={isSubmittingPrescription} onClose={() => setIsPrescriptionModalOpen(false)} onSubmit={handleAuthorizePrescriptions} />
          </div>
        )}

        {step === 'completed' && (
          <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
            <h2 className="text-xl font-bold tracking-tight text-navy-900">Pemeriksaan telah disahkan.</h2>
            <p className="text-sm leading-relaxed text-text-body">
              Lembar SOAP ditutup dan akses sesi berakhir. {authorizedMedications.length > 0 && `${authorizedMedications.length} obat resep telah dikirim untuk pengingat pasien.`}
            </p>
            <button type="button" onClick={handleResetForNextPatient} className="min-h-11 rounded-xl bg-navy-900 px-4 text-sm font-bold text-white hover:bg-navy-800">
              Periksa pasien berikutnya
            </button>
          </section>
        )}
      </WorkspacePublicFrame>
    </div>
  );
}
