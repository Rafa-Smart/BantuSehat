'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { loadSoapHistoryRecord, loadSoapHistoryRecords, recordLastSoapDate, SoapRepositoryImpl } from '@/composition/soap';
import { useActiveJourney } from '@/presentation/journey/use-active-journey';
import type { ExportedDocument, SoapRecord } from '@/domain/entities/soap';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';
import type { ISoapRepository } from '@/domain/repositories/soap-repository';
import { GetSoapPreviewUseCase } from '@/domain/usecases/get-soap-preview';
import { ExportSoapDocumentUseCase } from '@/domain/usecases/export-soap-document';

export interface SoapHistoryItem {
  record_id: string; record_number: string; created_at: string;
  consultation_id?: string | null; chief_complaint: string; clinical_summary: string;
}

const DEFAULT_COORDS = { latitude: -6.175392, longitude: 106.827153 };

/** State, pemuat, dan handler layar SOAP. */
export function useSoapScreen({ repository, initialCoords }: {
  repository?: ISoapRepository;
  initialCoords?: { latitude: number; longitude: number };
}) {
  const searchParams = useSearchParams();
  const requestedConsultationId = searchParams?.get('consultation_id') ?? undefined;
  const requestedRecordId = searchParams?.get('record_id') ?? undefined;
  const activeJourney = useActiveJourney();
  const repo = useMemo(() => repository ?? new SoapRepositoryImpl(), [repository]);
  const previewUseCase = useMemo(() => new GetSoapPreviewUseCase(repo), [repo]);
  const exportUseCase = useMemo(() => new ExportSoapDocumentUseCase(repo), [repo]);

  const [coords, setCoords] = useState(initialCoords ?? DEFAULT_COORDS);
  const [record, setRecord] = useState<SoapRecord | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportedDoc, setExportedDoc] = useState<ExportedDocument | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [soapHistory, setSoapHistory] = useState<SoapHistoryItem[]>([]);
  const [manualNote, setManualNote] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        () => { /* Keep default */ }, { timeout: 5000 },
      );
    }
  }, []);

  const refreshHistoryList = useCallback(async (): Promise<SoapHistoryItem[]> => {
    setIsHistoryLoading(true); setHistoryError(null);
    try {
      const items = (await loadSoapHistoryRecords()) as SoapHistoryItem[];
      setSoapHistory(items); return items;
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Riwayat SOAP belum dapat dimuat.'); return [];
    } finally { setIsHistoryLoading(false); }
  }, []);

  const loadRecord = useCallback(async (noteOverride?: string) => {
    setIsLoading(true); setErrorMessage(null);
    try {
      const res = await previewUseCase.execute({
        consultationId: requestedConsultationId ?? activeJourney?.chatConsultationId,
        labRecordIds: activeJourney?.scans.find((s) => s.tab === 'lab')?.recordIds.slice(),
        skinRecordIds: activeJourney?.scans.find((s) => s.tab === 'derma')?.recordIds.slice(),
        woundRecordIds: activeJourney?.scans.find((s) => s.tab === 'wound')?.recordIds.slice(),
        latitude: coords.latitude, longitude: coords.longitude,
        manualNote: noteOverride?.trim() || undefined,
      });
      setRecord(res); recordLastSoapDate(res.createdAt); void refreshHistoryList(); return true;
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memuat catatan rekam medis SOAP.'); return false;
    } finally { setIsLoading(false); }
  }, [previewUseCase, coords.latitude, coords.longitude, activeJourney, requestedConsultationId, refreshHistoryList]);

  useEffect(() => {
    let isCancelled = false;
    const timer = setTimeout(() => {
      if (isCancelled) return;
      void (async () => {
        const items = await refreshHistoryList();
        if (isCancelled) return;
        const targetId = requestedRecordId || items[0]?.record_id;
        if (!targetId) return;
        setIsLoading(true);
        try {
          const loaded = parseSoapPreviewResponse(await loadSoapHistoryRecord(targetId));
          if (!isCancelled) { setRecord(loaded); recordLastSoapDate(loaded.createdAt); }
        } catch (err: unknown) {
          if (!isCancelled) setErrorMessage(err instanceof Error ? err.message : 'Dokumen SOAP belum dapat dibuka.');
        } finally { if (!isCancelled) setIsLoading(false); }
      })();
    }, 0);
    return () => { isCancelled = true; clearTimeout(timer); };
  }, [requestedRecordId, refreshHistoryList]);

  const refreshCurrentRecord = async () => {
    if (!record) { await refreshHistoryList(); return; }
    setIsLoading(true); setErrorMessage(null);
    try { setRecord(parseSoapPreviewResponse(await loadSoapHistoryRecord(record.recordId))); await refreshHistoryList(); }
    catch (error) { setErrorMessage(error instanceof Error ? error.message : 'Catatan SOAP gagal diperbarui.'); }
    finally { setIsLoading(false); }
  };

  const handleSaveManualNote = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = manualNote.trim();
    if (!trimmed || isSavingNote) return;
    setIsSavingNote(true);
    try { const saved = await loadRecord(trimmed); if (saved) setManualNote(''); }
    finally { setIsSavingNote(false); }
  };

  const handleExport = async () => {
    if (!record) return;
    setIsExporting(true); setExportError(null);
    try {
      const doc = await exportUseCase.execute({ recordId: record.recordId, format: 'html' });
      setExportedDoc(doc); setIsModalOpen(true);
    } catch (err: unknown) {
      setExportError(err instanceof Error ? err.message : 'Gagal mengekspor dokumen rekam medis.');
    } finally { setIsExporting(false); }
  };

  const openSoapHistory = async () => { setIsHistoryOpen(true); await refreshHistoryList(); };
  const openSavedSoapRecord = async (recordId: string) => {
    setIsHistoryLoading(true); setHistoryError(null);
    try { setRecord(parseSoapPreviewResponse(await loadSoapHistoryRecord(recordId))); setIsHistoryOpen(false); }
    catch (error) { setHistoryError(error instanceof Error ? error.message : 'Dokumen SOAP ini belum dapat dibuka.'); }
    finally { setIsHistoryLoading(false); }
  };

  return {
    requestedConsultationId, requestedRecordId, activeJourney,
    record, isLoading, errorMessage, isExporting, exportedDoc, isModalOpen, setIsModalOpen,
    exportError, setExportError, isHistoryOpen, setIsHistoryOpen, isHistoryLoading,
    historyError, soapHistory, manualNote, setManualNote, isSavingNote,
    loadRecord, refreshHistoryList, refreshCurrentRecord, setRecord, handleSaveManualNote, handleExport,
    openSoapHistory, openSavedSoapRecord,
  };
}
