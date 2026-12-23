'use client';

import Link from 'next/link';
import { appendScanToJourney, sanitizeInternalAppHref, type ClinicalJourney } from '@/domain/entities/clinical-journey';
import { buildScreeningReturnHref } from '@/domain/entities/clinical-journey-views';
import { writeScanChatHandoff, type ScanChatHandoff } from '@/composition/scanner';
import { GlassSegmentedControl, type SegmentItem } from '@/presentation/components/glass-segmented-control';
import { BiotechIcon, CameraIcon, HealingIcon, HeartPulseIcon } from '@/presentation/components/icons';
import { HeartRatePanel } from '@/presentation/heart-rate/heart-rate-locked-view';
import { ScannerHeader } from '@/presentation/scanner/scanner-header';
import { ScannerFilePicker } from '@/presentation/scanner/scanner-file-picker';
import { LabResultsView } from '@/presentation/scanner/lab-results-view';
import { DermaResultsView } from '@/presentation/scanner/derma-results-view';
import { WoundResultsView } from '@/presentation/scanner/wound-results-view';
import { ScannerHistoryPanel } from '@/presentation/scanner/scanner-history-panel';
import { SaveToSoapButton } from '@/presentation/soap/save-to-soap-button';
import type { SoapSourcesPayload } from '@/domain/entities/soap';
import type { IScannerRepository } from '@/domain/repositories/scanner-repository';
import type { ReminderData } from '@/presentation/chat/reminder-suggestion-dialog';
import { HEART_RATE_SCANNER_TAB, useScannerHub, type ScannerHubProps } from './use-scanner-hub';
import './scanner-hub-screen.css';
import { writeChatResultContext } from '@/composition/chat';

export { type ScannerHubProps };

export function resolveScannerReturnHref(
  fromParam: string | null | undefined,
  recordParam: string | null | undefined,
  journey: ClinicalJourney | null,
): string | null {
  if (fromParam === 'screening' && recordParam && recordParam.trim().length > 0) {
    return sanitizeInternalAppHref(`/app/skrining?record=${encodeURIComponent(recordParam.trim())}`);
  }
  if (journey?.screening) {
    return buildScreeningReturnHref(journey);
  }
  return null;
}

export function PostScanJourneyCard({
  returnHref, moduleTitle, scanSummary, journeyId, chatHandoff, soapSources,
}: {
  returnHref: string | null; moduleTitle?: string; scanSummary: string;
  journeyId?: string | null; chatHandoff?: Omit<ScanChatHandoff, 'createdAt'> | null; soapSources?: SoapSourcesPayload;
}) {
  const journeyQuery = journeyId ? `?journey=${encodeURIComponent(journeyId)}` : '';
  const hasSoapSources = Boolean(soapSources && ((soapSources.lab_record_ids?.length ?? 0) > 0 || (soapSources.skin_record_ids?.length ?? 0) > 0 || (soapSources.wound_record_ids?.length ?? 0) > 0));
  return (
    <section aria-label="Langkah lanjutan setelah pemindaian" className="mt-5 rounded-3xl border border-teal-200 bg-teal-50/80 p-4 sm:p-5 space-y-3 shadow-xs">
      <div className="space-y-1">
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white border border-teal-200 text-[11px] font-bold text-teal-800">Pemindaian Tercatat dalam Perjalanan</span>
        <h3 className="text-sm font-extrabold text-navy-800">{moduleTitle ? `Langkah Lanjutan — ${moduleTitle}` : 'Langkah Lanjutan Anda'}</h3>
        <p className="text-xs text-text-muted leading-relaxed">{scanSummary}</p>
      </div>
      <div className="flex flex-col sm:flex-row flex-wrap gap-2">
        {returnHref && (<Link href={returnHref} className="min-h-11 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold transition-colors shadow-xs">&larr; Kembali ke Hasil Skrining</Link>)}
        <Link href={`/app/chat${journeyQuery}`} onClick={() => {
          if (chatHandoff) writeScanChatHandoff(chatHandoff);
          writeChatResultContext({
            title: chatHandoff?.referralSource ?? 'Hasil pemindaian',
            sources: { labRecordIds: soapSources?.lab_record_ids, skinRecordIds: soapSources?.skin_record_ids, woundRecordIds: soapSources?.wound_record_ids },
          });
        }} className="min-h-11 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 text-navy-800 text-xs font-bold transition-colors">Diskusikan di Chat AI</Link>
        <SaveToSoapButton sources={soapSources ?? {}} disabled={!hasSoapSources} label="Simpan ke SOAP" variant="secondary" className="min-h-11 !text-xs" />
      </div>
    </section>
  );
}

export interface ScannerHubScreenProps extends ScannerHubProps {
  className?: string;
}

const TAB_ITEMS: SegmentItem[] = [
  { label: 'Hasil Lab', icon: <BiotechIcon size={18} /> },
  { label: 'Kulit', icon: <CameraIcon size={18} /> },
  { label: 'Luka', icon: <HealingIcon size={18} /> },
  { label: 'Detak Jantung', icon: <HeartPulseIcon size={18} /> },
];

const GUIDE_CONFIG = [
  { title: 'Dokumen laboratorium', detail: 'Siapkan hasil lab yang terbaca jelas beserta rentang rujukannya.', format: 'PDF, DOCX, XLSX, PNG, atau JPG · maksimal 10 MB' },
  { title: 'Foto kulit', detail: 'Foto lesi dengan cahaya cukup, fokus tajam, dan tanpa filter.', format: 'PNG, JPG, atau WEBP · maksimal 10 MB' },
  { title: 'Foto luka', detail: 'Pastikan tepi dan dasar luka terlihat jelas di dalam foto.', format: 'PNG, JPG, atau WEBP · maksimal 10 MB' },
];

export function ScannerHubScreen(props: ScannerHubScreenProps) {
  // resultsRef dipisah agar objek `h` yang dibaca saat render tidak membawa ref.
  const { resultsRef, ...h } = useScannerHub(props);
  const { lab, skin, wound } = h;
  const isHeartRateTab = h.currentTab === HEART_RATE_SCANNER_TAB;
  const activeGuide = GUIDE_CONFIG[h.currentTab] ?? GUIDE_CONFIG[0]!;
  const activeCompletedScanSummary =
    h.currentTab === 0 && lab.labResult
      ? lab.labResult.biomarkers.filter((b) => b.status !== 'normal').length > 0
        ? `${lab.labResult.biomarkers.filter((b) => b.status !== 'normal').length} nilai lab di luar rentang rujukan.`
        : 'Semua biomarker lab dalam rentang normal.'
      : h.currentTab === 1 && skin.skinResult
        ? `Hasil DermaScan: ${skin.skinResult.label} (risiko ${skin.skinResult.riskCategory}).`
        : h.currentTab === 2 && wound.woundResult
          ? `Hasil WoundScan: ${wound.woundResult.label} (triase ${wound.woundResult.emergencyLevel}).`
          : null;

  return (
    <div className="scanner-page">
      <ScannerHeader />
      {h.screeningReturnHref && (
        <div role="region" aria-label="Konteks rujukan dari skrining" className="rounded-2xl border border-sky-200 bg-sky-50/85 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-navy-800">{h.activeJourney?.screening ? `Konteks Skrining: ${h.activeJourney.screening.moduleTitle}` : 'Anda datang dari hasil Skrining Kesehatan'}</p>
            {h.activeJourney?.screening?.summaryHighlight && (<p className="text-[11px] text-text-muted truncate">{h.activeJourney.screening.summaryHighlight}</p>)}
          </div>
          <Link href={h.screeningReturnHref} className="min-h-11 shrink-0 inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-white hover:bg-sky-100 border border-sky-300 text-sky-900 text-xs font-bold transition-colors">&larr; Kembali ke Hasil Skrining</Link>
        </div>
      )}
      <div className="scanner-modes">
        <div className="scanner-modes__heading">
          <div><span className="scanner-section-label">PILIH PEMERIKSAAN</span><h2>Ingin memindai apa?</h2></div>
          <p>Pilih jenis berkas, lengkapi keterangan yang diperlukan, lalu mulai analisis.</p>
        </div>
        <GlassSegmentedControl items={TAB_ITEMS} selectedIndex={h.currentTab} onChanged={h.handleTabChange} enabled={!h.isScanningActive} className="scanner-modes__tabs" />
      </div>
      {isHeartRateTab ? <HeartRatePanel /> : (<>
      <div className="scanner-input-layout">
        <ScannerFilePicker currentTab={h.currentTab} selectedFile={h.activeSelectedFile} previewUrl={h.currentTab === 1 ? skin.skinPreviewUrl : h.currentTab === 2 ? wound.woundPreviewUrl : null} isScanning={h.isScanningActive} labGender={lab.labGender} onSelectLabGender={lab.setLabGender} patientAgeYears={lab.patientAgeYears} onPatientAgeYearsChange={lab.setPatientAgeYears} skinEvolvingSigns={skin.skinEvolvingSigns} skinEvolutionAnswered={skin.skinEvolutionAnswered} onSelectSkinEvolution={(val) => { skin.setSkinEvolvingSigns(val); skin.setSkinEvolutionAnswered(true); }} skinNotes={skin.skinNotes} onChangeSkinNotes={skin.setSkinNotes} woundNotes={wound.woundNotes} onChangeWoundNotes={wound.setWoundNotes} includeProfile={h.includeProfile} onChangeIncludeProfile={h.setIncludeProfile} onFileSelected={h.handleActiveFileSelected} onClearFile={h.handleActiveClearFile} onAnalyze={h.handleActiveAnalyze} />
        <aside className="scanner-guide" aria-label="Panduan pemindaian">
          <span className="scanner-section-label">PANDUAN SINGKAT</span>
          <h2>{activeGuide.title}</h2>
          <p>{activeGuide.detail}</p>
          <div className="scanner-guide__format"><strong>Format berkas</strong><span>{activeGuide.format}</span></div>
          <div className="scanner-guide__privacy"><strong>Kendali ada pada Anda</strong><p>Berkas baru dikirim saat Anda menekan tombol analisis. Periksa area foto sebelum mengirimnya.</p></div>
        </aside>
      </div>
      <div ref={resultsRef} className="scanner-results">
        {h.currentTab === 0 && (<LabResultsView result={lab.labResult} errorMessage={lab.labError} isScanning={lab.isScanningLab} onRetry={lab.handleAnalyzeLab} onNavigateToRadar={h.handleRadarNavigation} />)}
        {h.currentTab === 1 && (<DermaResultsView result={skin.skinResult} originalImageUrl={skin.skinPreviewUrl} errorMessage={skin.skinError} isScanning={skin.isScanningSkin} onRetry={skin.handleAnalyzeSkin} onNavigateToRadar={h.handleRadarNavigation} />)}
        {h.currentTab === 2 && (<WoundResultsView result={wound.woundResult} errorMessage={wound.woundError} isScanning={wound.isScanningWound} onRetry={wound.handleAnalyzeWound} onNavigateToRadar={h.handleRadarNavigation} onScheduleReminder={wound.handleScheduleReminder} />)}
        {activeCompletedScanSummary && (
          <PostScanJourneyCard returnHref={h.screeningReturnHref} moduleTitle={h.activeJourney?.screening?.moduleTitle} scanSummary={activeCompletedScanSummary} journeyId={h.activeJourney?.id} chatHandoff={h.activeChatHandoff} soapSources={{ lab_record_ids: lab.labResult?.recordId ? [lab.labResult.recordId] : [], skin_record_ids: skin.skinResult?.recordId ? [skin.skinResult.recordId] : [], wound_record_ids: wound.woundResult?.recordId ? [wound.woundResult.recordId] : [] }} />
        )}
      </div>
      </>)}
      {(h.currentTab === 1 || h.currentTab === 2) && (<ScannerHistoryPanel kind={h.currentTab === 1 ? 'skin' : 'wound'} items={h.currentTab === 1 ? h.skinHistory : h.woundHistory} loading={h.historyLoading} error={h.historyError} onRefresh={h.onHistoryRefresh} />)}
    </div>
  );
}
