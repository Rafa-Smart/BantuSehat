'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { JourneyScanTab } from '@/domain/entities/clinical-journey';
import type { ScreeningEvaluation, ScreeningModule } from '@/domain/entities/screening';
import { clearActiveJourney } from '@/data/journey/journey-storage';
import {
  JourneyContextGuardModal,
  resolveJourneyTargetLabel,
} from '../../journey/journey-context-guard-modal';
import { useActiveJourney } from '../../journey/use-active-journey';
import { FrostedGlassCard } from '../../components/frosted-glass-card';
import { UiGlyph } from '../../components/ui-glyph';
import {
  ChatIcon,
  EmergencySirenIcon,
  NearMeIcon,
} from '../../components/icons';
import { ScreeningHandshakeCard } from './screening-handshake-card';
import { SaveToSoapButton } from '@/presentation/soap/save-to-soap-button';

export interface ScreeningResultViewProps {
  className?: string;
  selectedModule: ScreeningModule;
  evaluation: ScreeningEvaluation;
  buildScanHref: (tab: JourneyScanTab) => string;
  showHandshakeSuccess: boolean;
  handshakeSession: {
    handshakeId: string;
    pin: string;
    expiresAt: string;
    webReviewUrl?: string;
  } | null;
  isGeneratingHandshake: boolean;
  handshakeError: string | null;
  copiedSessionId: boolean;
  onCopySessionId: (handshakeId: string) => void;
  onGenerateHandshake: () => void;
  onBackToCatalog: () => void;
  onRestartScreening: () => void;
  onOpenHistory: () => void;
}

export function ScreeningResultView({
  className = '',
  selectedModule,
  evaluation,
  buildScanHref,
  showHandshakeSuccess,
  handshakeSession,
  isGeneratingHandshake,
  handshakeError,
  copiedSessionId,
  onCopySessionId,
  onGenerateHandshake,
  onBackToCatalog,
  onRestartScreening,
  onOpenHistory,
}: ScreeningResultViewProps) {
  const router = useRouter();
  const activeJourney = useActiveJourney();
  const [pendingGuard, setPendingGuard] = useState<{
    continueHref: string;
    freshHref: string;
    targetLabel: string;
  } | null>(null);

  const isEmergency = evaluation.riskLevel === 'emergency';
  const isHigh = evaluation.riskLevel === 'high';
  const isMedium = evaluation.riskLevel === 'medium';

  const prefillPrompt = encodeURIComponent(
    `Halo Dokter AI, saya baru saja melakukan skrining mandiri ${selectedModule.title} dengan hasil ${evaluation.title} (${evaluation.riskLevel.toUpperCase()}, Skor: ${evaluation.score}). Gejala/faktor pemicu: ${evaluation.triggeredRules.map((r) => r.description).join(', ')}. ${
      isEmergency
        ? 'Mohon saran pendamping sambil saya mencari bantuan medis darurat.'
        : 'Mohon evaluasi klinis dan langkah berikutnya.'
    }`,
  );

  return (
    <div className={`w-full max-w-xl mx-auto space-y-5 pb-20 sm:pb-8 text-left ${className}`}>
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToCatalog}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-800 hover:text-teal-700 transition-colors cursor-pointer"
        >
          &larr; Beranda Skrining
        </button>
        <span className="text-xs text-text-muted">{selectedModule.title}</span>
      </div>

      {evaluation.historySaved === false ? (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          Hasil skrining berhasil dihitung, tetapi riwayat belum tersimpan. Pastikan koneksi tersedia sebelum meninggalkan halaman ini.
        </div>
      ) : null}

      {/* Risk Badge Card */}
      <FrostedGlassCard
        radius={22}
        padding="p-5"
        className={`border text-left shadow-sm ${
          isEmergency
            ? 'bg-rose-50 border-rose-300'
            : isHigh
              ? 'bg-orange-50 border-orange-200'
              : isMedium
                ? 'bg-amber-50 border-amber-200'
                : 'bg-emerald-50 border-emerald-200'
        }`}
      >
        <div className="flex items-center justify-between mb-3">
          <UiGlyph name={isEmergency || isHigh ? 'emergency' : isMedium ? 'alert' : 'check'} size={28} />
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border shadow-xs ${
              isEmergency
                ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
                : isHigh
                  ? 'bg-rose-100 text-rose-800 border-rose-300'
                  : isMedium
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-emerald-100 text-emerald-800 border-emerald-300'
            }`}
          >
            Risiko {evaluation.riskLevel}
          </span>
        </div>

        <h2 className="text-lg font-extrabold text-navy-800 mb-1">
          {evaluation.title}
        </h2>
        <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
          {evaluation.summary}
        </p>

        <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs text-text-muted">
          <span>Skor Evaluasi: <strong>{evaluation.score}</strong></span>
          <span>Algoritma Deterministik Non-LLM</span>
        </div>
      </FrostedGlassCard>

      {/* Emergency Alert Banner */}
      {isEmergency && (
        <div className="p-4 bg-red-600 text-white rounded-2xl shadow-md space-y-2">
          <div className="flex items-center gap-2 font-black text-sm">
            <EmergencySirenIcon size={20} />
            <span>PERHATIAN MEDIS SEGERA DIBUTUHKAN!</span>
          </div>
          <p className="text-xs leading-relaxed text-red-50">
            Terdeteksi tanda bahaya kritis (Red Flag). Mohon segera menuju fasilitas gawat darurat (IGD) atau hubungi ambulans 119.
          </p>
          <div className="pt-2 flex gap-2">
            <Link
              href="/sos"
              className="px-4 py-2 bg-white text-red-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              <UiGlyph name="emergency" size={15} /><span>Hubungi 119 / SOS</span>
            </Link>
            <Link
              href="/app/radar"
              className="px-4 py-2 bg-red-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border border-red-500 shadow-sm"
            >
              <NearMeIcon size={14} />
              <span>Radar IGD Terdekat</span>
            </Link>
          </div>
        </div>
      )}

      {/* Triggered Rules & Red Flags Explanation */}
      {(evaluation.triggeredRules.length > 0 || evaluation.redFlags.length > 0) && (
        <FrostedGlassCard radius={20} padding="p-4 sm:p-5" className="bg-white/95 border-slate-200/90 space-y-3">
          <h2 className="text-xs font-bold text-navy-800 uppercase tracking-wider">
            Mengapa Risiko Ini Terdeteksi?
          </h2>

          {evaluation.redFlags.length > 0 && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-1">
              <span className="text-[11px] font-bold text-rose-900 block">
                Tanda Bahaya (Red Flag):
              </span>
              <ul className="list-disc list-inside text-xs text-rose-800 font-medium space-y-0.5">
                {evaluation.redFlags.map((rf, idx) => (
                  <li key={idx}>{rf}</li>
                ))}
              </ul>
            </div>
          )}

          {evaluation.triggeredRules.length > 0 && (
            <div className="space-y-1.5">
              {evaluation.triggeredRules.map((rule, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start justify-between gap-2 text-xs"
                >
                  <span className="text-slate-800 font-medium leading-relaxed">
                    • {rule.description}
                  </span>
                  {rule.scoreImpact > 0 && (
                    <span className="shrink-0 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                      +{rule.scoreImpact} poin
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </FrostedGlassCard>
      )}

      {/* Next Steps Checklist */}
      {evaluation.nextSteps.length > 0 && (
        <FrostedGlassCard radius={20} padding="p-4 sm:p-5" className="bg-white/95 border-slate-200/90 space-y-3">
          <h2 className="text-xs font-bold text-navy-800 uppercase tracking-wider">
            Langkah Selanjutnya yang Disarankan
          </h2>
          <ul className="space-y-2 text-xs">
            {evaluation.nextSteps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2 text-slate-800">
                <span className="w-5 h-5 rounded-full bg-teal-100 text-teal-800 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  {idx + 1}
                </span>
                <span className="leading-relaxed font-medium">{step}</span>
              </li>
            ))}
          </ul>
        </FrostedGlassCard>
      )}

      {/* Action Buttons: Handshake & Reminders */}
      <div className="space-y-3 pt-2">
        {isEmergency ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href="tel:119"
                className="py-4 px-4 bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer no-underline"
              >
                <EmergencySirenIcon size={18} />
                <span>Panggil Ambulans 119</span>
              </a>
              <Link
                href="/app/radar"
                className="py-4 px-4 bg-slate-900 hover:bg-black text-white font-extrabold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer no-underline"
              >
                <NearMeIcon size={18} />
                <span>Rute IGD Terdekat (Radar)</span>
              </Link>
            </div>

            {!showHandshakeSuccess ? (
              <button
                type="button"
                onClick={onGenerateHandshake}
                disabled={isGeneratingHandshake}
                className="w-full py-3.5 px-4 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                {isGeneratingHandshake ? (
                  <>
                    <LoadingSkeleton variant="inline" label="Memproses hasil" />
                    <span>Menyiapkan Doctor Handshake...</span>
                  </>
                ) : (
                  <>
                    <UiGlyph name="health" size={17} />
                    <span>Siapkan PIN Handshake untuk Dokter IGD</span>
                  </>
                )}
              </button>
            ) : null}

            <div className="pt-1 space-y-2">
              <SaveToSoapButton
                sources={{ screening_record_id: evaluation.recordId }}
                disabled={!evaluation.recordId}
                label="Simpan Hasil Skrining ke SOAP"
                variant="secondary"
                className="w-full"
              />
              <Link
                href={`/app/chat?prefill=${prefillPrompt}&send=1`}
                className="w-full py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer no-underline border border-slate-200"
              >
                <ChatIcon size={16} />
                <span>Tanya Dokter AI (Sambil Menunggu Bantuan Medis)</span>
              </Link>
              <p className="text-[10px] text-text-muted text-center mt-1">
                ⚠️ Dokter AI hanya pendamping informasi sementara dan tidak menggantikan penanganan darurat langsung di faskes.
              </p>
            </div>
          </div>
        ) : (
          <>
            <SaveToSoapButton
              sources={{ screening_record_id: evaluation.recordId }}
              disabled={!evaluation.recordId}
              label="Simpan Langsung ke SOAP"
              variant="secondary"
              className="w-full py-3.5"
            />
            <button
              type="button"
              onClick={() =>
                setPendingGuard({
                  continueHref: `/app/chat?prefill=${prefillPrompt}&send=1${
                    activeJourney ? `&journey=${encodeURIComponent(activeJourney.id)}` : ''
                  }`,
                  freshHref: '/app/chat',
                  targetLabel: resolveJourneyTargetLabel('/app/chat'),
                })
              }
              className="w-full py-4 px-4 bg-navy-800 hover:bg-navy-900 text-white font-extrabold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
            >
              <ChatIcon size={17} />
              <span>Konsultasikan Hasil Ini ke Dokter AI</span>
            </button>

            {!showHandshakeSuccess ? (
              <button
                type="button"
                onClick={onGenerateHandshake}
                disabled={isGeneratingHandshake}
                className="w-full py-4 px-4 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 disabled:opacity-60 text-white font-extrabold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
              >
                {isGeneratingHandshake ? (
                  <>
                    <LoadingSkeleton variant="inline" label="Memproses hasil" />
                    <span>Menyiapkan Doctor Handshake...</span>
                  </>
                ) : (
                  <>
                    <UiGlyph name="health" size={17} />
                    <span>Serahkan ke Dokter (Doctor Handshake)</span>
                  </>
                )}
              </button>
            ) : null}
          </>
        )}

        {showHandshakeSuccess && handshakeSession && (
          <ScreeningHandshakeCard
            handshakeSession={handshakeSession}
            copiedSessionId={copiedSessionId}
            onCopySessionId={onCopySessionId}
            handshakeError={handshakeError}
          />
        )}

        {/* Actionable Feature Handoffs */}
        <div className="space-y-2 pt-1">
          {evaluation.handoffTriggers.includes('derma') && (
            <button
              type="button"
              onClick={() =>
                setPendingGuard({
                  continueHref: buildScanHref('derma'),
                  freshHref: '/app/scan?tab=derma',
                  targetLabel: 'DermaScan (Pindai Ruam Kulit)',
                })
              }
              className="min-h-11 w-full py-3 px-4 bg-teal-50 hover:bg-teal-100 border border-teal-300 text-teal-900 font-extrabold rounded-2xl text-xs flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
            >
              <UiGlyph name="camera" size={16} />
              <span>Buka Kamera DermaScan (Pindai Ruam Kulit) &rarr;</span>
            </button>
          )}

          {evaluation.handoffTriggers.includes('lab') && (
            <button
              type="button"
              onClick={() =>
                setPendingGuard({
                  continueHref: buildScanHref('lab'),
                  freshHref: '/app/scan?tab=lab',
                  targetLabel: 'LabScan (Analisis Hasil Lab)',
                })
              }
              className="min-h-11 w-full py-3 px-4 bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-extrabold rounded-2xl text-xs flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
            >
              <UiGlyph name="document" size={16} />
              <span>Buka LabScan (Normalisasi & Analisis Hasil Lab) &rarr;</span>
            </button>
          )}

          {evaluation.handoffTriggers.includes('wound') && (
            <button
              type="button"
              onClick={() =>
                setPendingGuard({
                  continueHref: buildScanHref('wound'),
                  freshHref: '/app/scan?tab=wound',
                  targetLabel: 'WoundScan (Analisis Infeksi Luka)',
                })
              }
              className="min-h-11 w-full py-3 px-4 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-extrabold rounded-2xl text-xs flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
            >
              <UiGlyph name="bandage" size={16} />
              <span>Buka WoundScan (Analisis Infeksi Luka) &rarr;</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <Link
            href="/app/pengingat"
            className="py-3 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-navy-800 font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-colors text-center"
          >
            <UiGlyph name="time" size={16} />
            <span>Pasang Pengingat</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.print();
              }
            }}
            className="py-3 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-navy-800 font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-center"
          >
            <UiGlyph name="print" size={16} />
            <span>Cetak Resume</span>
          </button>

          <button
            type="button"
            onClick={onRestartScreening}
            className="py-3 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-navy-800 font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-center"
          >
            <UiGlyph name="refresh" size={16} />
            <span>Ulangi Skrining</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            className="py-3 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-teal-800 font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-center"
          >
            <UiGlyph name="document" size={16} />
            <span>Lihat Semua Riwayat</span>
          </button>
        </div>
      </div>

      <JourneyContextGuardModal
        open={Boolean(pendingGuard)}
        journeyTitle={selectedModule.title}
        riskLevel={evaluation.riskLevel}
        targetLabel={pendingGuard?.targetLabel ?? ''}
        onContinueContext={() => {
          if (!pendingGuard) return;
          const target = pendingGuard.continueHref;
          setPendingGuard(null);
          router.push(target);
        }}
        onStartFresh={() => {
          if (!pendingGuard) return;
          const target = pendingGuard.freshHref;
          clearActiveJourney();
          setPendingGuard(null);
          router.push(target);
        }}
        onCancel={() => setPendingGuard(null)}
      />
    </div>
  );
}
