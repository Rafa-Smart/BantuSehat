'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { GlassSegmentedControl, type SegmentItem } from '@/presentation/components/glass-segmented-control';
import { ScannerHeader } from '@/presentation/scanner/scanner-header';
import { ScannerFilePicker } from '@/presentation/scanner/scanner-file-picker';
import { LabResultsView } from '@/presentation/scanner/lab-results-view';
import { DermaResultsView } from '@/presentation/scanner/derma-results-view';
import { WoundResultsView } from '@/presentation/scanner/wound-results-view';
import type { LabScanResult, SkinScanResult, WoundScanResult } from '@/domain/entities/scanner';
import type { IScannerRepository } from '@/domain/repositories/scanner-repository';
import { ScannerRepositoryImpl } from '@/data/scanner/scanner-repository-impl';
import {
  ScanLabDocumentUseCase,
  ScanSkinLesionUseCase,
  ScanWoundUseCase,
} from '@/domain/usecases/scan-medical-document';
import type { ReminderData } from '@/presentation/chat/reminder-suggestion-dialog';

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

  // Sync tab with URL search parameter (?tab=lab | ?tab=derma | ?tab=luka)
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
    }, 0);
    return () => clearTimeout(timer);
  }, []);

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

    setIsScanningLab(true);
    setLabError(null);

    try {
      const res = await scanLabUseCase.execute({
        file: labFile,
        gender: labGender,
      });
      setLabResult(res);
      scrollToResults();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kegagalan saat menganalisis dokumen lab.';
      setLabError(msg);
      setLabResult(null);
    } finally {
      setIsScanningLab(false);
    }
  };

  const handleAnalyzeSkin = async () => {
    if (!skinFile) {
      setSkinError('Silakan pilih atau ambil foto lesi kulit terlebih dahulu.');
      return;
    }

    setIsScanningSkin(true);
    setSkinError(null);

    try {
      const res = await scanSkinUseCase.execute({
        file: skinFile,
        patientNotes: skinNotes.trim(),
        evolvingSigns: skinEvolvingSigns,
      });
      setSkinResult(res);
      scrollToResults();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kegagalan saat menganalisis lesi kulit.';
      setSkinError(msg);
      setSkinResult(null);
    } finally {
      setIsScanningSkin(false);
    }
  };

  const handleAnalyzeWound = async () => {
    if (!woundFile) {
      setWoundError('Silakan pilih atau ambil foto luka terlebih dahulu.');
      return;
    }

    setIsScanningWound(true);
    setWoundError(null);

    try {
      const res = await scanWoundUseCase.execute({
        file: woundFile,
        patientNotes: woundNotes.trim(),
      });
      setWoundResult(res);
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
        const existingV1 = localStorage.getItem('healty_reminders_v1');
        const listV1 = existingV1 ? (JSON.parse(existingV1) as unknown[]) : [];
        listV1.push({
          id: `rem-${Date.now()}`,
          title: data.title,
          type: data.type,
          times: data.times && data.times.length > 0 ? data.times : ['08:00'],
          startDate: data.startDate || new Date().toISOString().slice(0, 10),
          endDate: data.endDate,
          instructions: data.instructions,
          enabled: true,
          createdAtIso: new Date().toISOString(),
        });
        localStorage.setItem('healty_reminders_v1', JSON.stringify(listV1));

        const existingLegacy = localStorage.getItem('healty_local_reminders');
        const listLegacy = existingLegacy ? (JSON.parse(existingLegacy) as unknown[]) : [];
        listLegacy.push({
          id: `rem-${Date.now()}`,
          ...data,
          createdAt: new Date().toISOString(),
        });
        localStorage.setItem('healty_local_reminders', JSON.stringify(listLegacy));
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

  const handleActiveAnalyze = () => {
    if (currentTab === 0) handleAnalyzeLab();
    else if (currentTab === 1) handleAnalyzeSkin();
    else handleAnalyzeWound();
  };

  const tabItems: SegmentItem[] = [
    { label: 'Hasil Lab' },
    { label: 'Kulit' },
    { label: 'Luka' },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <ScannerHeader />

      {/* Segmented Control */}
      <div className="mb-4">
        <GlassSegmentedControl
          items={tabItems}
          selectedIndex={currentTab}
          onChanged={handleTabChange}
          enabled={!isScanningActive}
        />
      </div>

      {/* Input Dropzone & Options */}
      <ScannerFilePicker
        currentTab={currentTab}
        selectedFile={activeSelectedFile}
        previewUrl={currentTab === 1 ? skinPreviewUrl : currentTab === 2 ? woundPreviewUrl : null}
        isScanning={isScanningActive}
        labGender={labGender}
        onSelectLabGender={setLabGender}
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

      {/* Results Section */}
      <div ref={resultsRef} className="pt-2">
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
      </div>
    </div>
  );
}
