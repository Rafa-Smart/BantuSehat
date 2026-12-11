'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  appendScanToJourney,
  buildScreeningReturnHref,
  sanitizeInternalAppHref,
  type ClinicalJourney,
  type JourneyScanTab,
} from '@/domain/entities/clinical-journey';
import {
  readActiveJourney,
  writeActiveJourney,
} from '@/data/journey/journey-storage';
import { useActiveJourney } from '@/presentation/journey/use-active-journey';
import { scheduleLocalReminder } from '@/data/reminders/local-reminder-store';
import { GlassSegmentedControl, type SegmentItem } from '@/presentation/components/glass-segmented-control';
import { BiotechIcon, CameraIcon, HealingIcon } from '@/presentation/components/icons';
import { ScannerHeader } from '@/presentation/scanner/scanner-header';
import { ScannerFilePicker } from '@/presentation/scanner/scanner-file-picker';
import { LabResultsView } from '@/presentation/scanner/lab-results-view';
import { DermaResultsView } from '@/presentation/scanner/derma-results-view';
import { WoundResultsView } from '@/presentation/scanner/wound-results-view';
import { ScannerHistoryPanel } from '@/presentation/scanner/scanner-history-panel';
import { SaveToSoapButton } from '@/presentation/soap/save-to-soap-button';
import type { SoapSourcesPayload } from '@/domain/entities/soap';
import type {
  LabScanResult,
  SkinScanHistoryItem,
  SkinScanResult,
  WoundScanHistoryItem,
  WoundScanResult,
} from '@/domain/entities/scanner';
import type { IScannerRepository } from '@/domain/repositories/scanner-repository';
import { ScannerRepositoryImpl } from '@/data/scanner/scanner-repository-impl';
import {
  buildLabChatHandoff,
  buildSkinChatHandoff,
  buildWoundChatHandoff,
  writeScanChatHandoff,
  type ScanChatHandoff,
} from '@/data/scanner/scan-chat-handoff';
import {
  ScanLabDocumentUseCase,
  ScanSkinLesionUseCase,
  ScanWoundUseCase,
} from '@/domain/usecases/scan-medical-document';
import type { ReminderData } from '@/presentation/chat/reminder-suggestion-dialog';
import './scanner-hub-screen.css';

export function resolveScannerReturnHref(
  fromParam: string | null | undefined,
  recordParam: string | null | undefined,
  journey: ClinicalJourney | null,
): string | null {
  if (fromParam === 'screening' && recordParam && recordParam.trim().length > 0) {
    return sanitizeInternalAppHref(`/app/skrining?record=${encodeURIComponent(recordParam.trim())}`);
  }
  if (journey?.screening) {
    return sanitizeInternalAppHref(buildScreeningReturnHref(journey));
  }
  return null;
}

export function PostScanJourneyCard({
  returnHref,
  moduleTitle,
  scanSummary,
  journeyId,
  chatHandoff,
  soapSources,
}: {
  returnHref: string | null;
  moduleTitle?: string;
  scanSummary: string;
  journeyId?: string | null;
  chatHandoff?: Omit<ScanChatHandoff, 'createdAt'> | null;
  soapSources?: SoapSourcesPayload;
}) {
  const journeyQuery = journeyId ? `?journey=${encodeURIComponent(journeyId)}` : '';
  const hasSoapSources = Boolean(
    soapSources &&
      ((soapSources.lab_record_ids?.length ?? 0) > 0 ||
        (soapSources.skin_record_ids?.length ?? 0) > 0 ||
        (soapSources.wound_record_ids?.length ?? 0) > 0),
  );
  return (
    <section
      aria-label="Langkah lanjutan setelah pemindaian"
      className="mt-5 rounded-3xl border border-teal-200 bg-teal-50/80 p-4 sm:p-5 space-y-3 shadow-xs"
    >
      <div className="space-y-1">
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white border border-teal-200 text-[11px] font-bold text-teal-800">
          Pemindaian Tercatat dalam Perjalanan
        </span>
        <h3 className="text-sm font-extrabold text-navy-800">
          {moduleTitle ? `Langkah Lanjutan — ${moduleTitle}` : 'Langkah Lanjutan Anda'}
        </h3>
        <p className="text-xs text-text-muted leading-relaxed">{scanSummary}</p>
      </div>
      <div className="flex flex-col sm:flex-row flex-wrap gap-2">
        {returnHref && (
          <Link
            href={returnHref}
            className="min-h-11 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold transition-colors shadow-xs"
          >
            &larr; Kembali ke Hasil Skrining
          </Link>
        )}
        <Link
          href={`/app/chat${journeyQuery}`}
          onClick={() => {
            if (chatHandoff) writeScanChatHandoff(chatHandoff);
          }}
          className="min-h-11 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 text-navy-800 text-xs font-bold transition-colors"
        >
          Diskusikan di Chat AI
        </Link>
        <SaveToSoapButton
          sources={soapSources ?? {}}
          disabled={!hasSoapSources}
          label="Simpan ke SOAP"
          variant="secondary"
          className="min-h-11 !text-xs"
        />
      </div>
    </section>
  );
}

export interface ScannerHubScreenProps {
  repository?: IScannerRepository;
  initialTab?: number;
  onNavigateToRadar?: () => void;
  onScheduleReminder?: (data: ReminderData) => void;
}

export function ScannerHubScreen({
  repository,
  initialTab = 0,
  onNavigateToRadar,
  onScheduleReminder,
}: ScannerHubScreenProps) {
  const router = useRouter();
  const activeJourney = useActiveJourney();
  const [arrivalFrom, setArrivalFrom] = useState<string | null>(null);
  const [arrivalRecordId, setArrivalRecordId] = useState<string | null>(null);

  // Lazy initialize use cases with repository default
  const repo = useMemo(() => repository ?? new ScannerRepositoryImpl(), [repository]);
  const scanLabUseCase = useMemo(() => new ScanLabDocumentUseCase(repo), [repo]);
  const scanSkinUseCase = useMemo(() => new ScanSkinLesionUseCase(repo), [repo]);
  const scanWoundUseCase = useMemo(() => new ScanWoundUseCase(repo), [repo]);

  // Tab State
  const [currentTab, setCurrentTab] = useState<number>(initialTab);

  // Tab 0: LabScan State
  const [labFile, setLabFile] = useState<File | null>(null);
  const [labGender, setLabGender] = useState<'male' | 'female' | null>(null);
  const [patientAgeYears, setPatientAgeYears] = useState<number | null>(null);
  const [isScanningLab, setIsScanningLab] = useState(false);
  const [labResult, setLabResult] = useState<LabScanResult | null>(null);
  const [labError, setLabError] = useState<string | null>(null);

  // Tab 1: DermaScan State
  const [skinFile, setSkinFile] = useState<File | null>(null);
  const [skinPreviewUrl, setSkinPreviewUrl] = useState<string | null>(null);
  const [skinEvolvingSigns, setSkinEvolvingSigns] = useState<boolean | null>(null);
  const [skinEvolutionAnswered, setSkinEvolutionAnswered] = useState(false);
  const [skinNotes, setSkinNotes] = useState('');
  const [isScanningSkin, setIsScanningSkin] = useState(false);
  const [skinResult, setSkinResult] = useState<SkinScanResult | null>(null);
  const [skinError, setSkinError] = useState<string | null>(null);

  // Tab 2: WoundScan State
  const [woundFile, setWoundFile] = useState<File | null>(null);
  const [woundPreviewUrl, setWoundPreviewUrl] = useState<string | null>(null);
  const [woundNotes, setWoundNotes] = useState('');
  const [isScanningWound, setIsScanningWound] = useState(false);
  const [woundResult, setWoundResult] = useState<WoundScanResult | null>(null);
  const [woundError, setWoundError] = useState<string | null>(null);

  const [skinHistory, setSkinHistory] = useState<SkinScanHistoryItem[]>([]);
  const [woundHistory, setWoundHistory] = useState<WoundScanHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  // Results ref for autoscroll
  const resultsRef = useRef<HTMLDivElement>(null);

  const scrollToResults = () => {
    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      if (skinPreviewUrl) URL.revokeObjectURL(skinPreviewUrl);
      if (woundPreviewUrl) URL.revokeObjectURL(woundPreviewUrl);
    };
  }, [skinPreviewUrl, woundPreviewUrl]);

  // Sync tab and screening arrival params with URL search parameter
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam === 'derma' || tabParam === 'kulit') {
        setCurrentTab(1);
      } else if (tabParam === 'wound' || tabParam === 'luka') {
        setCurrentTab(2);
      } else if (tabParam === 'lab') {
        setCurrentTab(0);
      }
      setArrivalFrom(params.get('from'));
      setArrivalRecordId(params.get('record'));
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (currentTab !== 1 && currentTab !== 2) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setHistoryLoading(true);
      setHistoryError(null);
    });
    const request = currentTab === 1
      ? repo.listSkinScanHistory(20)
      : repo.listWoundScanHistory(20);
    request
      .then((items) => {
        if (!active) return;
        if (currentTab === 1) setSkinHistory(items as SkinScanHistoryItem[]);
        else setWoundHistory(items as WoundScanHistoryItem[]);
      })
      .catch((error: unknown) => {
        if (active) setHistoryError(error instanceof Error ? error.message : 'Riwayat scan gagal dimuat.');
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => { active = false; };
  }, [currentTab, historyRefreshKey, repo]);

  const recordScanProgress = (
    tab: JourneyScanTab,
    recordIds: readonly string[],
    highlight: string,
  ) => {
    const current = readActiveJourney();
    if (!current) return;
    writeActiveJourney(
      appendScanToJourney(current, { tab, recordIds, highlight }),
    );
  };

  // Handle Tab Switch
  const handleTabChange = (index: number) => {
    setCurrentTab(index);
  };

  // File Handlers per Tab
  const handleSelectLabFile = (file: File) => {
    setLabFile(file);
    setLabError(null);
  };

  const handleClearLabFile = () => {
    setLabFile(null);
    setLabResult(null);
    setLabError(null);
  };

  const handleSelectSkinFile = (file: File) => {
    if (skinPreviewUrl) URL.revokeObjectURL(skinPreviewUrl);
    setSkinFile(file);
    setSkinPreviewUrl(URL.createObjectURL(file));
    setSkinError(null);
    setSkinResult(null);
    setSkinNotes('');
    setSkinEvolvingSigns(null);
    setSkinEvolutionAnswered(false);
  };

  const handleClearSkinFile = () => {
    if (skinPreviewUrl) URL.revokeObjectURL(skinPreviewUrl);
    setSkinFile(null);
    setSkinPreviewUrl(null);
    setSkinResult(null);
    setSkinError(null);
  };

  const handleSelectWoundFile = (file: File) => {
    if (woundPreviewUrl) URL.revokeObjectURL(woundPreviewUrl);
    setWoundFile(file);
    setWoundPreviewUrl(URL.createObjectURL(file));
    setWoundError(null);
    setWoundResult(null);
    setWoundNotes('');
  };

  const handleClearWoundFile = () => {
    if (woundPreviewUrl) URL.revokeObjectURL(woundPreviewUrl);
    setWoundFile(null);
    setWoundPreviewUrl(null);
    setWoundResult(null);
    setWoundError(null);
  };

  // Execution Handlers per Tab
  const handleAnalyzeLab = async () => {
    if (!labFile) {
      setLabError('Silakan pilih berkas hasil laboratorium terlebih dahulu.');
      return;
    }
    if (!labGender) {
      setLabError('Silakan pilih acuan rentang rujukan (laki-laki atau perempuan).');
      return;
    }
    if (patientAgeYears === null) {
      setLabError('Silakan isi umur pasien agar batas nilai kritis dapat dipilih dengan benar.');
      return;
    }

    setIsScanningLab(true);
    setLabError(null);

    try {
      const res = await scanLabUseCase.execute({
        file: labFile,
        gender: labGender,
        patientAgeYears,
        consultationId: activeJourney?.chatConsultationId,
      });
      setLabResult(res);
      const abnormalCount = res.biomarkers.filter((b) => b.status !== 'normal').length;
      const highlight =
        abnormalCount > 0
          ? `${abnormalCount} nilai di luar rentang rujukan`
          : 'Semua biomarker dalam rentang normal';
      recordScanProgress('lab', res.recordId ? [res.recordId] : [], highlight);
      scrollToResults();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kegagalan saat menganalisis dokumen lab.';
      setLabError(msg);
      setLabResult(null);
    } finally {
      setIsScanningLab(false);
    }
  };

  const handleAnalyzeSkin = async (preparedFile?: File) => {
    const fileToAnalyze = preparedFile ?? skinFile;
    if (!fileToAnalyze) {
      setSkinError('Silakan pilih atau ambil foto lesi kulit terlebih dahulu.');
      return;
    }

    setIsScanningSkin(true);
    setSkinError(null);

    let analyzedPreviewUrl: string | null = null;
    try {
      if (preparedFile) analyzedPreviewUrl = URL.createObjectURL(preparedFile);
      const res = await scanSkinUseCase.execute({
        file: fileToAnalyze,
        patientNotes: skinNotes.trim(),
        evolvingSigns: skinEvolvingSigns,
        consultationId: activeJourney?.chatConsultationId,
      });
      setSkinResult(res);
      if (analyzedPreviewUrl) {
        if (skinPreviewUrl) URL.revokeObjectURL(skinPreviewUrl);
        setSkinPreviewUrl(analyzedPreviewUrl);
        analyzedPreviewUrl = null;
      }
      recordScanProgress(
        'derma',
        res.recordId ? [res.recordId] : [],
        `${res.label} (risiko ${res.riskCategory})`,
      );
      setHistoryRefreshKey((value) => value + 1);
      scrollToResults();
    } catch (err: unknown) {
      if (analyzedPreviewUrl) URL.revokeObjectURL(analyzedPreviewUrl);
      const msg = err instanceof Error ? err.message : 'Terjadi kegagalan saat menganalisis lesi kulit.';
      setSkinError(msg);
      setSkinResult(null);
    } finally {
      setIsScanningSkin(false);
    }
  };

  const handleAnalyzeWound = async (preparedFile?: File) => {
    const fileToAnalyze = preparedFile ?? woundFile;
    if (!fileToAnalyze) {
      setWoundError('Silakan pilih atau ambil foto luka terlebih dahulu.');
      return;
    }

    setIsScanningWound(true);
    setWoundError(null);

    try {
      const res = await scanWoundUseCase.execute({
        file: fileToAnalyze,
        patientNotes: woundNotes.trim(),
        consultationId: activeJourney?.chatConsultationId,
      });
      setWoundResult(res);
      recordScanProgress(
        'wound',
        res.recordId ? [res.recordId] : [],
        `${res.label} (triase ${res.emergencyLevel})`,
      );
      setHistoryRefreshKey((value) => value + 1);
      scrollToResults();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kegagalan saat menganalisis luka.';
      setWoundError(msg);
      setWoundResult(null);
    } finally {
      setIsScanningWound(false);
    }
  };

  // Default Radar Navigation
  const handleRadarNavigation = () => {
    if (onNavigateToRadar) {
      onNavigateToRadar();
    } else {
      router.push('/app/radar');
    }
  };

  // Default Reminder Schedule Handler
  const handleScheduleReminder = (data: ReminderData) => {
    if (onScheduleReminder) {
      onScheduleReminder(data);
    } else {
      try {
        scheduleLocalReminder(data);
      } catch {
        // Storage unavailable
      }
    }
  };

  // Selected file and actions based on current tab
  const activeSelectedFile =
    currentTab === 0 ? labFile : currentTab === 1 ? skinFile : woundFile;
  const isScanningActive =
    currentTab === 0 ? isScanningLab : currentTab === 1 ? isScanningSkin : isScanningWound;

  const handleActiveFileSelected = (file: File) => {
    if (currentTab === 0) handleSelectLabFile(file);
    else if (currentTab === 1) handleSelectSkinFile(file);
    else handleSelectWoundFile(file);
  };

  const handleActiveClearFile = () => {
    if (currentTab === 0) handleClearLabFile();
    else if (currentTab === 1) handleClearSkinFile();
    else handleClearWoundFile();
  };

  const handleActiveAnalyze = (preparedFile?: File) => {
    if (currentTab === 0) handleAnalyzeLab();
    else if (currentTab === 1) handleAnalyzeSkin(preparedFile);
    else handleAnalyzeWound(preparedFile);
  };

  const tabItems: SegmentItem[] = [
    { label: 'Hasil Lab', icon: <BiotechIcon size={18} /> },
    { label: 'Kulit', icon: <CameraIcon size={18} /> },
    { label: 'Luka', icon: <HealingIcon size={18} /> },
  ];

  const activeGuide = [
    {
      title: 'Dokumen laboratorium',
      detail: 'Siapkan hasil lab yang terbaca jelas beserta rentang rujukannya.',
      format: 'PDF, DOCX, XLSX, PNG, atau JPG · maksimal 10 MB',
    },
    {
      title: 'Foto kulit',
      detail: 'Foto lesi dengan cahaya cukup, fokus tajam, dan tanpa filter.',
      format: 'PNG, JPG, atau WEBP · maksimal 10 MB',
    },
    {
      title: 'Foto luka',
      detail: 'Pastikan tepi dan dasar luka terlihat jelas di dalam foto.',
      format: 'PNG, JPG, atau WEBP · maksimal 10 MB',
    },
  ][currentTab]!;

  const screeningReturnHref = resolveScannerReturnHref(
    arrivalFrom,
    arrivalRecordId,
    activeJourney,
  );

  const activeCompletedScanSummary =
    currentTab === 0 && labResult
      ? labResult.biomarkers.filter((b) => b.status !== 'normal').length > 0
        ? `${labResult.biomarkers.filter((b) => b.status !== 'normal').length} nilai lab di luar rentang rujukan.`
        : 'Semua biomarker lab dalam rentang normal.'
      : currentTab === 1 && skinResult
        ? `Hasil DermaScan: ${skinResult.label} (risiko ${skinResult.riskCategory}).`
        : currentTab === 2 && woundResult
          ? `Hasil WoundScan: ${woundResult.label} (triase ${woundResult.emergencyLevel}).`
          : null;

  const activeChatHandoff =
    currentTab === 0 && labResult
      ? buildLabChatHandoff(labResult)
      : currentTab === 1 && skinResult
        ? buildSkinChatHandoff(skinResult)
        : currentTab === 2 && woundResult
          ? buildWoundChatHandoff(woundResult)
          : null;

  return (
    <div className="scanner-page">
      {/* Header */}
      <ScannerHeader />

      {screeningReturnHref && (
        <div
          role="region"
          aria-label="Konteks rujukan dari skrining"
          className="rounded-2xl border border-sky-200 bg-sky-50/85 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-navy-800">
              {activeJourney?.screening
                ? `Konteks Skrining: ${activeJourney.screening.moduleTitle}`
                : 'Anda datang dari hasil Skrining Kesehatan'}
            </p>
            {activeJourney?.screening?.summaryHighlight && (
              <p className="text-[11px] text-text-muted truncate">
                {activeJourney.screening.summaryHighlight}
              </p>
            )}
          </div>
          <Link
            href={screeningReturnHref}
            className="min-h-11 shrink-0 inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-white hover:bg-sky-100 border border-sky-300 text-sky-900 text-xs font-bold transition-colors"
          >
            &larr; Kembali ke Hasil Skrining
          </Link>
        </div>
      )}

      {/* Segmented Control */}
      <div className="scanner-modes">
        <div className="scanner-modes__heading">
          <div>
            <span className="scanner-section-label">PILIH PEMERIKSAAN</span>
            <h2>Ingin memindai apa?</h2>
          </div>
          <p>Pilih jenis berkas, lengkapi keterangan yang diperlukan, lalu mulai analisis.</p>
        </div>
        <GlassSegmentedControl
          items={tabItems}
          selectedIndex={currentTab}
          onChanged={handleTabChange}
          enabled={!isScanningActive}
          className="scanner-modes__tabs"
        />
      </div>

      {/* Input Dropzone & Options */}
      <div className="scanner-input-layout">
      <ScannerFilePicker
        currentTab={currentTab}
        selectedFile={activeSelectedFile}
        previewUrl={currentTab === 1 ? skinPreviewUrl : currentTab === 2 ? woundPreviewUrl : null}
        isScanning={isScanningActive}
        labGender={labGender}
        onSelectLabGender={setLabGender}
        patientAgeYears={patientAgeYears}
        onPatientAgeYearsChange={setPatientAgeYears}
        skinEvolvingSigns={skinEvolvingSigns}
        skinEvolutionAnswered={skinEvolutionAnswered}
        onSelectSkinEvolution={(val) => {
          setSkinEvolvingSigns(val);
          setSkinEvolutionAnswered(true);
        }}
        skinNotes={skinNotes}
        onChangeSkinNotes={setSkinNotes}
        woundNotes={woundNotes}
        onChangeWoundNotes={setWoundNotes}
        onFileSelected={handleActiveFileSelected}
        onClearFile={handleActiveClearFile}
        onAnalyze={handleActiveAnalyze}
      />
      <aside className="scanner-guide" aria-label="Panduan pemindaian">
        <span className="scanner-section-label">PANDUAN SINGKAT</span>
        <h2>{activeGuide.title}</h2>
        <p>{activeGuide.detail}</p>
        <div className="scanner-guide__format">
          <strong>Format berkas</strong>
          <span>{activeGuide.format}</span>
        </div>
        <div className="scanner-guide__privacy">
          <strong>Kendali ada pada Anda</strong>
          <p>Berkas baru dikirim saat Anda menekan tombol analisis. Periksa area foto sebelum mengirimnya.</p>
        </div>
      </aside>
      </div>

      {/* Results Section */}
      <div ref={resultsRef} className="scanner-results">
        {currentTab === 0 && (
          <LabResultsView
            result={labResult}
            errorMessage={labError}
            isScanning={isScanningLab}
            onRetry={handleAnalyzeLab}
            onNavigateToRadar={handleRadarNavigation}
          />
        )}

        {currentTab === 1 && (
          <DermaResultsView
            result={skinResult}
            originalImageUrl={skinPreviewUrl}
            errorMessage={skinError}
            isScanning={isScanningSkin}
            onRetry={handleAnalyzeSkin}
            onNavigateToRadar={handleRadarNavigation}
          />
        )}

        {currentTab === 2 && (
          <WoundResultsView
            result={woundResult}
            errorMessage={woundError}
            isScanning={isScanningWound}
            onRetry={handleAnalyzeWound}
            onNavigateToRadar={handleRadarNavigation}
            onScheduleReminder={handleScheduleReminder}
          />
        )}

        {activeCompletedScanSummary && (
          <PostScanJourneyCard
            returnHref={screeningReturnHref}
            moduleTitle={activeJourney?.screening?.moduleTitle}
            scanSummary={activeCompletedScanSummary}
            journeyId={activeJourney?.id}
            chatHandoff={activeChatHandoff}
            soapSources={{
              lab_record_ids: labResult?.recordId ? [labResult.recordId] : [],
              skin_record_ids: skinResult?.recordId ? [skinResult.recordId] : [],
              wound_record_ids: woundResult?.recordId ? [woundResult.recordId] : [],
            }}
          />
        )}
      </div>

      {(currentTab === 1 || currentTab === 2) && (
        <ScannerHistoryPanel
          kind={currentTab === 1 ? 'skin' : 'wound'}
          items={currentTab === 1 ? skinHistory : woundHistory}
          loading={historyLoading}
          error={historyError}
          onRefresh={() => setHistoryRefreshKey((value) => value + 1)}
        />
      )}
    </div>
  );
}
