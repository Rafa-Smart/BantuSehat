'use client';

import { useState } from 'react';
import Link from 'next/link';
import { getJourneyTabDisplayName, type ClinicalJourney } from '@/domain/entities/clinical-journey';
import { buildJourneySummaryText, buildScreeningReturnHref } from '@/domain/entities/clinical-journey-views';
import { clearActiveJourney } from '@/composition/journey';
import { useActiveJourney } from './use-active-journey';

export function shouldShowJourneyBanner(
  currentPath: string,
  journey: ClinicalJourney | null,
): journey is ClinicalJourney {
  if (!journey || journey.status !== 'active') return false;
  if (currentPath.startsWith('/sos') || currentPath.startsWith('/consent')) return false;
  if (journey.screening?.riskLevel === 'emergency') return false;
  return Boolean(journey.screening || journey.scans.length > 0);
}

export function ActiveJourneyBannerContent({
  journey,
  currentPath,
  onDismiss,
}: {
  journey: ClinicalJourney;
  currentPath: string;
  onDismiss: () => void;
}) {
  const [confirmClose, setConfirmClose] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const screening = journey.screening;
  const returnHref = buildScreeningReturnHref(journey);
  const onScreeningRoute = currentPath.startsWith('/app/skrining');
  const recommendedScanTab = screening?.recommendedScanTab;
  const hasCompletedRecommendedScan = Boolean(
    recommendedScanTab && journey.scans.some((s) => s.tab === recommendedScanTab),
  );

  const primaryAction =
    onScreeningRoute && recommendedScanTab && !hasCompletedRecommendedScan
      ? {
          href: `/app/scan?tab=${encodeURIComponent(recommendedScanTab)}&from=screening${
            screening?.recordId ? `&record=${encodeURIComponent(screening.recordId)}` : ''
          }&journey=${encodeURIComponent(journey.id)}`,
          label:
            recommendedScanTab === 'lab'
              ? 'Lanjut ke LabScan →'
              : recommendedScanTab === 'derma'
                ? 'Lanjut ke DermaScan →'
                : 'Lanjut ke WoundScan →',
        }
      : screening
        ? {
            href: returnHref,
            label: '← Kembali ke Hasil Skrining',
          }
        : null;

  const scanTrailLabel = journey.scans
    .map((s) => getJourneyTabDisplayName(s.tab))
    .join(', ');

  return (
    <aside
      role="region"
      aria-live="polite"
      aria-label="Perjalanan klinis aktif"
      className="mb-5 rounded-2xl border border-sky-200/90 bg-white/90 px-3.5 py-2.5 shadow-xs backdrop-blur-sm"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0 flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-teal-600" />
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-navy-800 truncate">
              {screening ? screening.moduleTitle : 'Perjalanan Klinis Aktif'}
              {screening ? ` · Risiko ${screening.riskLevel.toUpperCase()}` : ''}
              {scanTrailLabel ? ` → ${scanTrailLabel}` : ''}
            </p>
            {screening?.summaryHighlight && (
              <p className="text-[11px] text-text-muted truncate">
                {screening.summaryHighlight}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {primaryAction && !onScreeningRoute && (
            <Link
              href={primaryAction.href}
              className="min-h-11 inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-teal-600"
            >
              {primaryAction.label}
            </Link>
          )}
          {primaryAction && onScreeningRoute && (
            <Link
              href={primaryAction.href}
              className="min-h-11 inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-bold transition-colors"
            >
              {primaryAction.label}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="min-h-11 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-800 text-xs font-semibold cursor-pointer transition-colors"
          >
            {expanded ? 'Tutup Detail' : 'Detail'}
          </button>
          {!confirmClose ? (
            <button
              type="button"
              onClick={() => setConfirmClose(true)}
              aria-label="Tutup perjalanan klinis aktif"
              className="min-h-11 px-3 py-2 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 text-text-muted hover:text-rose-700 text-xs font-semibold cursor-pointer transition-colors"
            >
              Tutup
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onDismiss}
                className="min-h-11 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Yakin Tutup?
              </button>
              <button
                type="button"
                onClick={() => setConfirmClose(false)}
                className="min-h-11 px-2.5 py-2 rounded-xl bg-slate-100 text-navy-800 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
            </div>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-200/80 text-xs text-slate-700 whitespace-pre-line leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>{buildJourneySummaryText(journey)}</span>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              href={`/app/chat?journey=${encodeURIComponent(journey.id)}`}
              className="min-h-11 inline-flex items-center px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold"
            >
              Chat AI
            </Link>
            <Link
              href={`/app/catatan?journey=${encodeURIComponent(journey.id)}`}
              className="min-h-11 inline-flex items-center px-3 py-1.5 rounded-xl bg-slate-100 text-navy-800 text-xs font-bold"
            >
              Catatan SOAP
            </Link>
          </div>
        </div>
      )}
    </aside>
  );
}

export function ActiveJourneyBanner({ currentPath }: { currentPath: string }) {
  const journey = useActiveJourney();

  if (!shouldShowJourneyBanner(currentPath, journey)) {
    return null;
  }

  return (
    <ActiveJourneyBannerContent
      journey={journey}
      currentPath={currentPath}
      onDismiss={() => clearActiveJourney()}
    />
  );
}
