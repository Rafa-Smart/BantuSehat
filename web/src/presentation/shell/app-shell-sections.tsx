'use client';

import { type ReactNode } from 'react';
import Link from 'next/link';
import { ActiveJourneyBanner } from '../journey/active-journey-banner';
import { JourneyContextGuardModal, buildJourneyCarryHref, resolveJourneyTargetLabel } from '../journey/journey-context-guard-modal';
import type { ClinicalJourney } from '@/domain/entities/clinical-journey';
import { clearActiveJourney } from '@/composition/journey';
import { WorkspacePageHeader } from '../workspace/workspace-page-header';
import styles from './app-shell-layout.module.css';

interface ShellMainProps {
  showNav: boolean;
  className: string;
  title?: string;
  description?: string;
  headerAction?: ReactNode;
  currentPath: string;
  needsConsent: boolean;
  isPatientRole: boolean;
  isUnauthorizedRoute: boolean;
  navSubtitle: string;
  children: ReactNode;
}

export function ShellMain({
  showNav, className, title, description, headerAction, currentPath,
  needsConsent, isPatientRole, isUnauthorizedRoute, navSubtitle, children,
}: ShellMainProps) {
  return (
    <main data-with-nav={showNav} className={`${styles.content} min-w-0 flex-1 ${className}`}>
      {title ? (
        <div className="mb-5"><WorkspacePageHeader title={title} description={description} titleAction={headerAction} /></div>
      ) : null}

      {needsConsent && isPatientRole ? (
        <aside
          role="alert"
          aria-label="Peringatan persetujuan privasi pasien"
          className="mb-6 p-4 rounded-2xl bg-amber-50/90 border border-amber-200/90 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-900"
        >
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 text-amber-800 font-bold text-sm"
            >
              !
            </div>
            <div className="text-xs sm:text-sm">
              <p className="font-bold">Persetujuan Privasi Pasien Belum Lengkap</p>
              <p className="text-amber-800/80 text-[11px] sm:text-xs">
                Sesuai UU PDP No. 27/2022, persetujuan privasi aktif diperlukan sebelum fitur klinis &amp; AI (Chat, Pindai, Skrining, dsb.) dapat digunakan.
              </p>
            </div>
          </div>
          <Link
            href={`/consent?redirect=${encodeURIComponent(currentPath)}`}
            className="shrink-0 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition-colors"
          >
            Setujui Sekarang
          </Link>
        </aside>
      ) : null}

      {isPatientRole ? <ActiveJourneyBanner currentPath={currentPath} /> : null}

      {isUnauthorizedRoute ? (
        <div className="mx-auto max-w-lg rounded-3xl bg-white/90 p-8 text-center shadow-sm ring-1 ring-slate-200/80">
          <p className="text-sm font-bold text-navy-800">
            Halaman ini tidak tersedia untuk peran akun Anda.
          </p>
          <p className="mt-2 text-xs text-text-muted">
            Mengalihkan otomatis ke {navSubtitle}…
          </p>
        </div>
      ) : (
        children
      )}
    </main>
  );
}

export function ShellJourneyGuard({ pendingNavGuard, activeJourney, isSavingGuardSoap, guardSoapError, setIsSavingGuardSoap, setGuardSoapError, setPendingNavGuard, executeNavigation }: { pendingNavGuard: { path: string; index: number; } | null; activeJourney: ClinicalJourney | null; isSavingGuardSoap: boolean; guardSoapError: string | null; setIsSavingGuardSoap: React.Dispatch<React.SetStateAction<boolean>>; setGuardSoapError: React.Dispatch<React.SetStateAction<string | null>>; setPendingNavGuard: React.Dispatch<React.SetStateAction<{ path: string; index: number; } | null>>; executeNavigation: (path: string, index: number) => void }) {
  return (
    <>
      <JourneyContextGuardModal
        open={Boolean(
          pendingNavGuard &&
            (activeJourney?.screening ||
              activeJourney?.chatConsultationId ||
              activeJourney?.scans.length),
        )}
        journeyTitle={
          activeJourney?.screening?.moduleTitle ??
          (activeJourney?.scans.length
            ? `Pemindaian (${activeJourney.scans.length} temuan)`
            : 'Sesi Konsultasi AI')
        }
        riskLevel={activeJourney?.screening?.riskLevel}
        targetLabel={pendingNavGuard ? resolveJourneyTargetLabel(pendingNavGuard.path) : ''}
        isSavingSoap={isSavingGuardSoap}
        soapError={guardSoapError}
        onSaveToSoapAndExit={async () => {
          if (!pendingNavGuard || isSavingGuardSoap) return;
          setIsSavingGuardSoap(true);
          setGuardSoapError(null);
          try {
            const { DefaultSoapClient, recordLastSoapDate } = await import('@/composition/soap');
            await new DefaultSoapClient().fetchSoapPreview({
              consultation_id: activeJourney?.chatConsultationId,
            });
            recordLastSoapDate();
            const target = pendingNavGuard.path;
            const idx = pendingNavGuard.index;
            clearActiveJourney();
            setPendingNavGuard(null);
            executeNavigation(target, idx);
          } catch (err) {
            setGuardSoapError(
              err instanceof Error
                ? err.message
                : 'Gagal menyimpan sesi ke Catatan SOAP.',
            );
          } finally {
            setIsSavingGuardSoap(false);
          }
        }}
        onContinueContext={() => {
          if (!pendingNavGuard || !activeJourney) return;
          const target = buildJourneyCarryHref(pendingNavGuard.path, activeJourney.id);
          const idx = pendingNavGuard.index;
          setGuardSoapError(null);
          setPendingNavGuard(null);
          executeNavigation(target, idx);
        }}
        onStartFresh={() => {
          if (!pendingNavGuard) return;
          const target = pendingNavGuard.path;
          const idx = pendingNavGuard.index;
          clearActiveJourney();
          setGuardSoapError(null);
          setPendingNavGuard(null);
          executeNavigation(target, idx);
        }}
        onCancel={() => {
          setGuardSoapError(null);
          setPendingNavGuard(null);
        }}
      />
    </>
  );
}
