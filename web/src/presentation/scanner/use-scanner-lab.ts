'use client';

import { useState, useMemo } from 'react';
import type { LabScanResult } from '@/domain/entities/scanner';
import type { ClinicalJourney, JourneyScanTab } from '@/domain/entities/clinical-journey';
import type { IScannerRepository } from '@/domain/repositories/scanner-repository';
import { ScanLabDocumentUseCase } from '@/domain/usecases/scan-medical-document';

interface UseScannerLabOptions {
  repo: IScannerRepository;
  activeJourney: ClinicalJourney | null;
  onProgress: (tab: JourneyScanTab, recordIds: readonly string[], highlight: string) => void;
  onScrollToResults: () => void;
}

/** State dan handler tab Hasil Lab pada layar scanner. */
export function useScannerLab({ repo, activeJourney, onProgress, onScrollToResults }: UseScannerLabOptions) {
  const scanLabUseCase = useMemo(() => new ScanLabDocumentUseCase(repo), [repo]);

  const [labFile, setLabFile] = useState<File | null>(null);
  const [labGender, setLabGender] = useState<'male' | 'female' | null>(null);
  const [patientAgeYears, setPatientAgeYears] = useState<number | null>(null);
  const [isScanningLab, setIsScanningLab] = useState(false);
  const [labResult, setLabResult] = useState<LabScanResult | null>(null);
  const [labError, setLabError] = useState<string | null>(null);

  const handleSelectLabFile = (file: File) => { setLabFile(file); setLabError(null); };
  const handleClearLabFile = () => { setLabFile(null); setLabResult(null); setLabError(null); };

  const handleAnalyzeLab = async () => {
    if (!labFile) { setLabError('Silakan pilih berkas hasil laboratorium terlebih dahulu.'); return; }
    if (!labGender) { setLabError('Silakan pilih acuan rentang rujukan (laki-laki atau perempuan).'); return; }
    if (patientAgeYears === null) { setLabError('Silakan isi umur pasien agar batas nilai kritis dapat dipilih dengan benar.'); return; }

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
      const highlight = abnormalCount > 0
        ? `${abnormalCount} nilai di luar rentang rujukan`
        : 'Semua biomarker dalam rentang normal';
      onProgress('lab', res.recordId ? [res.recordId] : [], highlight);
      onScrollToResults();
    } catch (err: unknown) {
      setLabError(err instanceof Error ? err.message : 'Terjadi kegagalan saat menganalisis dokumen lab.');
      setLabResult(null);
    } finally {
      setIsScanningLab(false);
    }
  };

  return {
    labFile, labGender, setLabGender, patientAgeYears, setPatientAgeYears,
    isScanningLab, labResult, labError,
    handleSelectLabFile, handleClearLabFile, handleAnalyzeLab,
  };
}
