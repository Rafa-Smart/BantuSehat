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
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/50 via-white to-gray-50 text-gray-900 py-8 px-4 sm:px-6 lg:px-8">
      {/* Top Navbar Brand */}
      <header className="max-w-4xl mx-auto mb-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-xl shadow-md">
            +
          </div>
          <div>
            <span className="font-black text-lg text-emerald-900 tracking-tight">
              MediCore AI <span className="text-emerald-600 font-semibold text-sm">/ Periksa</span>
            </span>
            <span className="block text-[11px] font-semibold text-gray-500">
              Dual-View RME & Clinical Handshake (Permenkes No. 24/2022)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Mode Nakes Faskes
          </span>
        </div>
      </header>

      {/* Main Flow Content */}
      <main className="max-w-4xl mx-auto">
        {step === 'pin_entry' && (
          <div className="py-6">
            <PinVerificationCard
              initialSessionId={initialSessionId}
              initialPin={initialPin}
              isLoading={isLoading}
              errorMessage={errorMessage}
              onVerify={handleVerifyPin}
            />
          </div>
        )}

        {step === 'reviewing' && soapBundle && (
          <div className="space-y-6">
            <ClinicalQuickSheet
              handshakeId={handshakeId}
              bundle={soapBundle}
              expiresAt={expiresAt}
              onOpenPrescriptionModal={() => setIsPrescriptionModalOpen(true)}
            />

            <PrescriptionFormModal
              isOpen={isPrescriptionModalOpen}
              isSubmitting={isSubmittingPrescription}
              onClose={() => setIsPrescriptionModalOpen(false)}
              onSubmit={handleAuthorizePrescriptions}
            />
          </div>
        )}

        {step === 'completed' && (
          <div className="py-8 max-w-lg mx-auto">
            <FrostedGlassCard radius={24} padding="p-8" className="bg-white text-center shadow-xl border border-emerald-100">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>

              <h2 className="text-xl font-black text-gray-900 tracking-tight">
                Pemeriksaan Telah Disahkan!
              </h2>
              <p className="text-xs text-gray-500 mt-2 leading-relaxed">
                Lembar pemeriksaan SOAP telah ditutup dan sesi handshake telah hangus otomatis.
                {authorizedMedications.length > 0 && (
                  <span className="block mt-1 text-emerald-700 font-semibold">
                    {authorizedMedications.length} obat resep resmi telah terkirim dan disinkronkan ke jam alarm minum obat di ponsel pasien.
                  </span>
                )}
              </p>

              <div className="mt-6 pt-5 border-t border-gray-100">
                <button
                  onClick={handleResetForNextPatient}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md transition-all cursor-pointer"
                >
                  Periksa Pasien Berikutnya &rarr;
                </button>
              </div>
            </FrostedGlassCard>
          </div>
        )}
      </main>
    </div>
  );
}
