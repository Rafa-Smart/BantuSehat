'use client';

import { type ReactNode } from 'react';
import Link from 'next/link';
import { ActiveJourneyBanner } from '../journey/active-journey-banner';
import { JourneyContextGuardModal, buildJourneyCarryHref, resolveJourneyTargetLabel } from '../journey/journey-context-guard-modal';
import type { ClinicalJourney } from '@/domain/entities/clinical-journey';
import { clearActiveJourney } from '@/composition/journey';
import { BrandMark } from '../components/brand-mark';
import { BinoMascot, type BinoPose } from '../components/bino-mascot';

export function ShellMobileHeader({ title, isPatientRole, setIsSosModalOpen, navSubtitle }: { title: string | undefined; isPatientRole: boolean; setIsSosModalOpen: React.Dispatch<React.SetStateAction<boolean>>; navSubtitle: "Panel Admin" | "Portal Dokter" | "Ruang kesehatan Anda" | "Memverifikasi akses…" }) {
  return (
    <>
      <header className="md:hidden sticky top-0 z-30 px-3 pt-3 pb-2 sm:px-5">
        <div className="flex min-h-[60px] items-center justify-between gap-3 rounded-[24px] bg-white/88 px-3.5 shadow-[0_10px_35px_rgba(16,72,86,0.08)] ring-1 ring-white/90 backdrop-blur-xl">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-sky-100 ring-1 ring-white/90">
              <BrandMark className="h-8 w-8" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs font-bold text-navy-800 leading-tight">
                BantuSehat
              </span>
              {title ? (
                <span className="block max-w-[38vw] truncate text-[11px] font-medium text-text-muted leading-none">
                  {title}
                </span>
              ) : null}
            </div>
          </div>

          {isPatientRole ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsSosModalOpen(true)}
                aria-label="Kirim darurat SOS dengan countdown"
                className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-rose-50 px-3.5 text-rose-800 ring-1 ring-rose-200/80 text-xs font-bold transition-[background-color,transform] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-rose-100 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-rose-500"
              >
                <span className="h-2 w-2 rounded-full bg-rose-600" />
                119 SOS
              </button>
              <Link
                href="/sos"
                aria-label="Buka halaman pengaturan darurat SOS"
                title="Pengaturan & Panduan SOS"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-rose-200/80 bg-white/80 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
              >
                ⚙️
              </Link>
            </div>
          ) : (
            <span className="rounded-full bg-sky-50 px-3 py-1.5 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200/80">
              {navSubtitle}
            </span>
          )}
        </div>
      </header>
    </>
  );
}

export function ShellMain({ showNav, className, title, currentPath, isRestrictedRole, pagePose, needsConsent, isPatientRole, isUnauthorizedRoute, navSubtitle, children }: { showNav: boolean; className: string; title: string | undefined; currentPath: string; isRestrictedRole: boolean; pagePose: BinoPose; needsConsent: boolean; isPatientRole: boolean; isUnauthorizedRoute: boolean; navSubtitle: "Panel Admin" | "Portal Dokter" | "Ruang kesehatan Anda" | "Memverifikasi akses…"; children: ReactNode }) {
  return (
    <>
      <main
        className={`min-w-0 flex-1 w-full max-w-[1480px] mx-auto p-4 md:px-7 md:py-8 xl:px-12 2xl:px-16 ${
          showNav ? 'pb-40 md:pb-10' : ''
        } ${className}`}
      >
        {title && currentPath !== '/app' && !isRestrictedRole ? (
          <div className="mb-8 hidden items-center justify-between gap-4 rounded-[26px] bg-white/55 px-5 py-3 ring-1 ring-white/90 md:flex">
            <h1 className="text-[clamp(1.5rem,2vw,2rem)] font-bold text-navy-800 tracking-tight">
              {title}
            </h1>
            <div className="flex items-center gap-3 shrink-0">
              <BinoMascot pose={pagePose} className="h-14 w-auto shrink-0" sizes="56px" />
            </div>
          </div>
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

        {title && currentPath !== '/app' && !isRestrictedRole ? (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-[22px] bg-white/65 px-4 py-2 ring-1 ring-white/90 md:hidden">
            <span className="min-w-0 truncate text-sm font-bold text-navy-800">{title}</span>
            <BinoMascot pose={pagePose} className="h-11 w-auto shrink-0" sizes="44px" />
          </div>
        ) : null}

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
    </>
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
