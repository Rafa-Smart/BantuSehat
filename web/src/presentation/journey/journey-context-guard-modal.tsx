'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import type { ClinicalJourney } from '@/domain/entities/clinical-journey';

const CLINICAL_SESSION_PREFIXES = [
  '/app/skrining',
  '/app/chat',
  '/app/pindai',
  '/app/scan',
  '/app/radar',
];

function resolveSectionPrefix(path: string): string | null {
  const clean = path.split('?')[0] || '';
  return CLINICAL_SESSION_PREFIXES.find((prefix) => clean.startsWith(prefix)) ?? null;
}

export function shouldPromptJourneyContextGuard(
  currentPath: string,
  targetPath: string,
  journey: ClinicalJourney | null,
): boolean {
  if (!journey || journey.status !== 'active') return false;
  const hasClinicalData = Boolean(
    journey.screening || journey.chatConsultationId || journey.scans.length > 0,
  );
  if (!hasClinicalData) return false;

  const currentSection = resolveSectionPrefix(currentPath);
  if (!currentSection) return false;
  const targetClean = targetPath.split('?')[0] || '';
  if (targetClean === currentSection || targetClean.startsWith(`${currentSection}/`)) {
    return false;
  }
  return true;
}

export function resolveJourneyTargetLabel(targetPath: string): string {
  if (targetPath.startsWith('/app/chat')) return 'Chat AI Klinis';
  if (targetPath.startsWith('/app/scan') || targetPath.startsWith('/app/pindai')) {
    return 'Pemindaian Lab / Kulit / Luka';
  }
  if (targetPath.startsWith('/app/radar')) return 'Radar Faskes & Apotek';
  if (targetPath.startsWith('/app/catatan')) return 'Catatan Dokter (SOAP)';
  if (targetPath.startsWith('/app/konsultasi')) return 'Konsultasi Dokter';
  if (targetPath.startsWith('/komunitas')) return 'Komunitas';
  if (targetPath === '/app') return 'Beranda';
  return 'Halaman Berikutnya';
}

export function buildJourneyCarryHref(targetPath: string, journeyId: string): string {
  const [pathname, existingQuery] = targetPath.split('?');
  const params = new URLSearchParams(existingQuery ?? '');
  params.set('journey', journeyId);
  return `${pathname}?${params.toString()}`;
}

export interface JourneyContextGuardModalProps {
  open: boolean;
  journeyTitle: string;
  riskLevel?: string;
  targetLabel: string;
  isSavingSoap?: boolean;
  soapError?: string | null;
  onSaveToSoapAndExit?: () => void;
  onContinueContext: () => void;
  onStartFresh: () => void;
  onCancel: () => void;
}

export function JourneyContextGuardModal({
  open,
  journeyTitle,
  riskLevel,
  targetLabel,
  isSavingSoap = false,
  soapError = null,
  onSaveToSoapAndExit,
  onContinueContext,
  onStartFresh,
  onCancel,
}: JourneyContextGuardModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="journey-guard-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-3xl border border-sky-200 bg-white p-6 shadow-xl space-y-4 text-left">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
              <span className="h-2 w-2 rounded-full bg-teal-600" />
              Sesi Pemeriksaan Aktif
            </span>
            <h2
              id="journey-guard-title"
              className="text-base font-extrabold text-navy-800 leading-snug pt-1"
            >
              Keluar Sesi atau Simpan ke Catatan SOAP?
            </h2>
          </div>
          {riskLevel && (
            <span className="shrink-0 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[10px] font-extrabold uppercase text-amber-900">
              Risiko {riskLevel}
            </span>
          )}
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1">
          <p className="text-xs font-extrabold text-navy-800">{journeyTitle}</p>
          <p className="text-xs text-text-muted leading-relaxed">
            Anda akan berpindah ke <strong>{targetLabel}</strong>. Apakah Anda ingin menyimpan hasil
            sesi ini ke riwayat <strong>Catatan SOAP</strong> sebelum keluar sesi?
          </p>
        </div>

        {soapError && (
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {soapError}
          </p>
        )}

        <div className="flex flex-col gap-2 pt-1">
          {onSaveToSoapAndExit && (
            <button
              type="button"
              disabled={isSavingSoap}
              onClick={onSaveToSoapAndExit}
              className="min-h-11 w-full rounded-xl bg-navy-900 hover:bg-navy-800 px-4 py-2.5 text-xs font-bold text-white cursor-pointer transition-colors disabled:opacity-50"
            >
              {isSavingSoap ? <><BusySkeleton /> Menyimpan ke Catatan SOAP…</> : 'Simpan ke Catatan SOAP & Keluar Sesi'}
            </button>
          )}
          <button
            type="button"
            disabled={isSavingSoap}
            onClick={onContinueContext}
            className="min-h-11 w-full rounded-xl bg-teal-700 hover:bg-teal-800 px-4 py-2.5 text-xs font-bold text-white cursor-pointer transition-colors disabled:opacity-50"
          >
            Lanjutkan dalam Konteks Ini
          </button>
          <button
            type="button"
            disabled={isSavingSoap}
            onClick={onStartFresh}
            className="min-h-11 w-full rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-800 cursor-pointer transition-colors disabled:opacity-50"
          >
            Keluar Sesi Tanpa Simpan ke SOAP
          </button>
          <button
            type="button"
            disabled={isSavingSoap}
            onClick={onCancel}
            className="min-h-11 w-full rounded-xl bg-slate-100 hover:bg-slate-200 px-4 py-2.5 text-xs font-semibold text-navy-800 cursor-pointer transition-colors disabled:opacity-50"
          >
            Tetap di Sini
          </button>
        </div>
      </div>
    </div>
  );
}
