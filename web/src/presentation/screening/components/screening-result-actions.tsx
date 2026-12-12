'use client';

import Link from 'next/link';
import type { ScreeningEvaluation } from '@/domain/entities/screening';
import type { JourneyScanTab } from '@/domain/entities/clinical-journey';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { SaveToSoapButton } from '@/presentation/soap/save-to-soap-button';
import { UiGlyph } from '../../components/ui-glyph';
import { ChatIcon, EmergencySirenIcon, NearMeIcon } from '../../components/icons';

export interface ResultGuardTarget {
  continueHref: string;
  freshHref: string;
  targetLabel: string;
}

interface HandshakeButtonProps {
  show: boolean;
  generating: boolean;
  onClick: () => void;
  className: string;
  idleLabel: string;
}

function HandshakeButton({ show, generating, onClick, className, idleLabel }: HandshakeButtonProps) {
  if (!show) return null;
  return (
    <button type="button" onClick={onClick} disabled={generating} className={className}>
      {generating ? (
        <>
          <LoadingSkeleton variant="inline" label="Memproses hasil" />
          <span>Menyiapkan Doctor Handshake...</span>
        </>
      ) : (
        <>
          <UiGlyph name="health" size={17} />
          <span>{idleLabel}</span>
        </>
      )}
    </button>
  );
}

interface StandardActionsProps {
  evaluation: ScreeningEvaluation;
  showHandshakeSuccess: boolean;
  isGeneratingHandshake: boolean;
  onGenerateHandshake: () => void;
  onConsultAi: () => void;
}

interface ActionsProps extends Omit<StandardActionsProps, 'onConsultAi'> {
  prefillPrompt: string;
}

export function ScreeningEmergencyActions({
  evaluation,
  prefillPrompt,
  showHandshakeSuccess,
  isGeneratingHandshake,
  onGenerateHandshake,
}: ActionsProps) {
  return (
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

      <HandshakeButton
        show={!showHandshakeSuccess}
        generating={isGeneratingHandshake}
        onClick={onGenerateHandshake}
        className="w-full py-3.5 px-4 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
        idleLabel="Siapkan PIN Handshake untuk Dokter IGD"
      />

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
  );
}

export function ScreeningStandardActions({
  evaluation,
  showHandshakeSuccess,
  isGeneratingHandshake,
  onGenerateHandshake,
  onConsultAi,
}: StandardActionsProps) {
  return (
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
        onClick={onConsultAi}
        className="w-full py-4 px-4 bg-navy-800 hover:bg-navy-900 text-white font-extrabold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
      >
        <ChatIcon size={17} />
        <span>Konsultasikan Hasil Ini ke Dokter AI</span>
      </button>

      <HandshakeButton
        show={!showHandshakeSuccess}
        generating={isGeneratingHandshake}
        onClick={onGenerateHandshake}
        className="w-full py-4 px-4 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 disabled:opacity-60 text-white font-extrabold rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
        idleLabel="Serahkan ke Dokter (Doctor Handshake)"
      />
    </>
  );
}

interface HandoffProps {
  evaluation: ScreeningEvaluation;
  buildScanHref: (tab: JourneyScanTab) => string;
  onRequestGuard: (target: ResultGuardTarget) => void;
}

export function ScreeningHandoffButtons({ evaluation, buildScanHref, onRequestGuard }: HandoffProps) {
  return (
    <div className="space-y-2 pt-1">
      {evaluation.handoffTriggers.includes('derma') && (
        <button
          type="button"
          onClick={() =>
            onRequestGuard({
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
            onRequestGuard({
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
            onRequestGuard({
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
  );
}

export function ScreeningResultFooterButtons({
  onRestartScreening,
  onOpenHistory,
}: {
  onRestartScreening: () => void;
  onOpenHistory: () => void;
}) {
  return (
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
  );
}
