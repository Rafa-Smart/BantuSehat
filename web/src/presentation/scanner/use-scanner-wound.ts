'use client';

import { useState, useEffect, useMemo } from 'react';
import type { WoundScanResult } from '@/domain/entities/scanner';
import type { ClinicalJourney, JourneyScanTab } from '@/domain/entities/clinical-journey';
import type { IScannerRepository } from '@/domain/repositories/scanner-repository';
import { ScanWoundUseCase } from '@/domain/usecases/scan-medical-document';
import { scheduleLocalReminder } from '@/composition/reminders';
import type { ReminderData } from '@/presentation/chat/reminder-suggestion-dialog';

interface UseScannerWoundOptions {
  repo: IScannerRepository;
  activeJourney: ClinicalJourney | null;
  includeProfile: boolean;
  onProgress: (tab: JourneyScanTab, recordIds: readonly string[], highlight: string) => void;
  onScrollToResults: () => void;
  onHistoryRefresh: () => void;
  onScheduleReminder?: (data: ReminderData) => void;
}

/** State dan handler tab WoundScan (luka) pada layar scanner. */
export function useScannerWound({ repo, activeJourney, includeProfile, onProgress, onScrollToResults, onHistoryRefresh, onScheduleReminder }: UseScannerWoundOptions) {
  const scanWoundUseCase = useMemo(() => new ScanWoundUseCase(repo), [repo]);

  const [woundFile, setWoundFile] = useState<File | null>(null);
  const [woundPreviewUrl, setWoundPreviewUrl] = useState<string | null>(null);
  const [woundNotes, setWoundNotes] = useState('');
  const [isScanningWound, setIsScanningWound] = useState(false);
  const [woundResult, setWoundResult] = useState<WoundScanResult | null>(null);
  const [woundError, setWoundError] = useState<string | null>(null);

  useEffect(() => {
    return () => { if (woundPreviewUrl) URL.revokeObjectURL(woundPreviewUrl); };
  }, [woundPreviewUrl]);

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

  const handleAnalyzeWound = async (preparedFile?: File) => {
    const fileToAnalyze = preparedFile ?? woundFile;
    if (!fileToAnalyze) { setWoundError('Silakan pilih atau ambil foto luka terlebih dahulu.'); return; }
    setIsScanningWound(true);
    setWoundError(null);
    try {
      const res = await scanWoundUseCase.execute({
        file: fileToAnalyze,
        patientNotes: woundNotes.trim(),
        consultationId: activeJourney?.chatConsultationId,
        includeProfile,
      });
      setWoundResult(res);
      onProgress('wound', res.recordId ? [res.recordId] : [], `${res.label} (triase ${res.emergencyLevel})`);
      onHistoryRefresh();
      onScrollToResults();
    } catch (err: unknown) {
      setWoundError(err instanceof Error ? err.message : 'Terjadi kegagalan saat menganalisis luka.');
      setWoundResult(null);
    } finally {
      setIsScanningWound(false);
    }
  };

  const handleScheduleReminder = (data: ReminderData) => {
    if (onScheduleReminder) {
      onScheduleReminder(data);
    } else {
      try { scheduleLocalReminder(data); } catch { /* Storage unavailable */ }
    }
  };

  return {
    woundFile, woundPreviewUrl, woundNotes, setWoundNotes,
    isScanningWound, woundResult, woundError,
    handleSelectWoundFile, handleClearWoundFile, handleAnalyzeWound, handleScheduleReminder,
  };
}
