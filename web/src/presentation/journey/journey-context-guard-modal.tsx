'use client';

import type { ClinicalJourney } from '@/domain/entities/clinical-journey';

export function shouldPromptJourneyContextGuard(
  currentPath: string,
  targetPath: string,
  journey: ClinicalJourney | null,
): boolean {
  if (!journey || journey.status !== 'active') return false;
  if (!journey.screening) return false;
  if (!currentPath.startsWith('/app/skrining')) return false;
  if (targetPath.startsWith('/app/skrining')) return false;

  return (
    targetPath.startsWith('/app/chat') ||
    targetPath.startsWith('/app/scan') ||
    targetPath.startsWith('/app/pindai') ||
    targetPath.startsWith('/app/radar') ||
    targetPath.startsWith('/app/catatan')
  );
}

export function resolveJourneyTargetLabel(targetPath: string): string {
  if (targetPath.startsWith('/app/chat')) return 'Chat AI Klinis';
  if (targetPath.startsWith('/app/scan') || targetPath.startsWith('/app/pindai')) {
    return 'Pemindaian Lab / Kulit / Luka';
  }
  if (targetPath.startsWith('/app/radar')) return 'Radar Faskes & Apotek';
  if (targetPath.startsWith('/app/catatan')) return 'Catatan Dokter (SOAP)';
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
  onContinueContext: () => void;
  onStartFresh: () => void;
  onCancel: () => void;
}

export function JourneyContextGuardModal({
  open,
  journeyTitle,
  riskLevel,
  targetLabel,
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
              Konteks Pemeriksaan Aktif
            </span>
            <h2
              id="journey-guard-title"
              className="text-base font-extrabold text-navy-800 leading-snug pt-1"
            >
              Anda Masih di Konteks Pemeriksaan Ini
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
            Anda akan menuju <strong>{targetLabel}</strong>. Data skrining dan jawaban Anda dapat
            otomatis dibawa agar AI dan fitur lain tidak menanyakan ulang hal yang sama.
          </p>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={onContinueContext}
            className="min-h-11 w-full rounded-xl bg-teal-700 hover:bg-teal-800 px-4 py-2.5 text-xs font-bold text-white cursor-pointer transition-colors"
          >
            Lanjutkan dalam Konteks Ini
          </button>
          <button
            type="button"
            onClick={onStartFresh}
            className="min-h-11 w-full rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-800 cursor-pointer transition-colors"
          >
            Akhiri Konteks &amp; Mulai Baru
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 w-full rounded-xl bg-slate-100 hover:bg-slate-200 px-4 py-2.5 text-xs font-semibold text-navy-800 cursor-pointer transition-colors"
          >
            Tetap di Sini
          </button>
        </div>
      </div>
    </div>
  );
}
