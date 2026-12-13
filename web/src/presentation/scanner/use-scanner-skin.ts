'use client';

import { useState, useEffect, useMemo } from 'react';
import type { SkinScanResult } from '@/domain/entities/scanner';
import type { ClinicalJourney, JourneyScanTab } from '@/domain/entities/clinical-journey';
import type { IScannerRepository } from '@/domain/repositories/scanner-repository';
import { ScanSkinLesionUseCase } from '@/domain/usecases/scan-medical-document';

interface UseScannerSkinOptions {
  repo: IScannerRepository;
  activeJourney: ClinicalJourney | null;
  includeProfile: boolean;
  onProgress: (tab: JourneyScanTab, recordIds: readonly string[], highlight: string) => void;
  onScrollToResults: () => void;
  onHistoryRefresh: () => void;
}

/** State dan handler tab DermaScan (kulit) pada layar scanner. */
export function useScannerSkin({ repo, activeJourney, includeProfile, onProgress, onScrollToResults, onHistoryRefresh }: UseScannerSkinOptions) {
  const scanSkinUseCase = useMemo(() => new ScanSkinLesionUseCase(repo), [repo]);

  const [skinFile, setSkinFile] = useState<File | null>(null);
  const [skinPreviewUrl, setSkinPreviewUrl] = useState<string | null>(null);
  const [skinEvolvingSigns, setSkinEvolvingSigns] = useState<boolean | null>(null);
  const [skinEvolutionAnswered, setSkinEvolutionAnswered] = useState(false);
  const [skinNotes, setSkinNotes] = useState('');
  const [isScanningSkin, setIsScanningSkin] = useState(false);
  const [skinResult, setSkinResult] = useState<SkinScanResult | null>(null);
  const [skinError, setSkinError] = useState<string | null>(null);

  useEffect(() => {
    return () => { if (skinPreviewUrl) URL.revokeObjectURL(skinPreviewUrl); };
  }, [skinPreviewUrl]);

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

  const handleAnalyzeSkin = async (preparedFile?: File) => {
    const fileToAnalyze = preparedFile ?? skinFile;
    if (!fileToAnalyze) { setSkinError('Silakan pilih atau ambil foto lesi kulit terlebih dahulu.'); return; }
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
        includeProfile,
      });
      setSkinResult(res);
      if (analyzedPreviewUrl) {
        if (skinPreviewUrl) URL.revokeObjectURL(skinPreviewUrl);
        setSkinPreviewUrl(analyzedPreviewUrl);
        analyzedPreviewUrl = null;
      }
      onProgress('derma', res.recordId ? [res.recordId] : [], `${res.label} (risiko ${res.riskCategory})`);
      onHistoryRefresh();
      onScrollToResults();
    } catch (err: unknown) {
      if (analyzedPreviewUrl) URL.revokeObjectURL(analyzedPreviewUrl);
      setSkinError(err instanceof Error ? err.message : 'Terjadi kegagalan saat menganalisis lesi kulit.');
      setSkinResult(null);
    } finally {
      setIsScanningSkin(false);
    }
  };

  return {
    skinFile, skinPreviewUrl, skinEvolvingSigns, setSkinEvolvingSigns,
    skinEvolutionAnswered, setSkinEvolutionAnswered, skinNotes, setSkinNotes,
    isScanningSkin, skinResult, skinError,
    handleSelectSkinFile, handleClearSkinFile, handleAnalyzeSkin,
  };
}
