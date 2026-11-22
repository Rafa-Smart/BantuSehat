'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import type { ExportedDocument, SoapRecord } from '@/domain/entities/soap';
import type { ISoapRepository } from '@/domain/repositories/soap-repository';
import { SoapRepositoryImpl } from '@/data/soap/soap-repository-impl';
import { GetSoapPreviewUseCase } from '@/domain/usecases/get-soap-preview';
import { ExportSoapDocumentUseCase } from '@/domain/usecases/export-soap-document';
import { SoapHeader } from './soap-header';
import { PatientMetaBanner } from './patient-meta-banner';
import { SoapSubjectiveCard } from './soap-subjective-card';
import { SoapObjectiveCard } from './soap-objective-card';
import { SoapAssessmentCard } from './soap-assessment-card';
import { SoapPlanCard } from './soap-plan-card';
import { IntegritySealCard } from './integrity-seal-card';
import { SoapActionToolbar } from './soap-action-toolbar';
import { SoapExportModal } from './soap-export-modal';

export interface SoapScreenProps {
  repository?: ISoapRepository;
  initialCoords?: { latitude: number; longitude: number };
  className?: string;
}

const DEFAULT_COORDS = {
  latitude: -6.175392,
  longitude: 106.827153,
}; // Jakarta Pusat / Monas fallback

export function SoapScreen({
  repository,
  initialCoords,
  className = '',
}: SoapScreenProps) {
  const repo = useMemo(() => repository ?? new SoapRepositoryImpl(), [repository]);
  const previewUseCase = useMemo(() => new GetSoapPreviewUseCase(repo), [repo]);
  const exportUseCase = useMemo(() => new ExportSoapDocumentUseCase(repo), [repo]);

  const [coords, setCoords] = useState(initialCoords ?? DEFAULT_COORDS);
  const [record, setRecord] = useState<SoapRecord | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Document Export State
  const [isExporting, setIsExporting] = useState(false);
  const [exportedDoc, setExportedDoc] = useState<ExportedDocument | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Obtain geolocation if available in browser
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        () => {
          // Keep default coords
        },
        { timeout: 5000 },
      );
    }
  }, []);

  const loadRecord = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await previewUseCase.execute({
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      setRecord(res);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal memuat catatan rekam medis SOAP. Silakan coba beberapa saat lagi.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [previewUseCase, coords.latitude, coords.longitude]);

  // Load record on mount avoiding synchronous setState in effect
  useEffect(() => {
    let isCancelled = false;
    const timer = setTimeout(() => {
      if (!isCancelled) {
        loadRecord();
      }
    }, 0);
    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [loadRecord]);

  const handleExport = async () => {
    if (!record) return;
    setIsExporting(true);
    setExportError(null);
    try {
      const doc = await exportUseCase.execute({
        recordId: record.recordId,
        format: 'html',
      });
      setExportedDoc(doc);
      setIsModalOpen(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal mengekspor dokumen rekam medis. Periksa koneksi internet Anda.';
      setExportError(msg);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className={`max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-20 space-y-6 ${className}`}>
      {/* Header */}
      <SoapHeader
        isLoading={isLoading}
        onRefresh={loadRecord}
      />

      {/* Loading State */}
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="p-12 text-center bg-surfacePure border border-sky200 rounded-3xl shadow-xs"
        >
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-sky50 border border-sky200 text-sky600 font-mono text-xl animate-spin mb-3">
            ↻
          </div>
          <h3 className="text-sm font-bold text-navy900">
            Menyusun Catatan Medis S-O-A-P…
          </h3>
          <p className="text-xs text-textMuted mt-1">
            Mengolah sintesis klinis, anamnesis, temuan skrining, dan stempel digital SHA-256.
          </p>
        </div>
      )}

      {/* Error Banner */}
      {!isLoading && errorMessage && (
        <div
          role="alert"
          className="p-6 bg-rose-50 border border-rose-200 rounded-3xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="text-rose-600 text-lg">⚠️</span>
            <div>
              <h3 className="text-sm font-bold text-rose-900">
                Gagal Memuat Rekam Medis Elektronik
              </h3>
              <p className="text-xs text-rose-700 mt-0.5">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadRecord}
            className="self-start sm:self-auto px-4 py-2 text-xs font-bold text-white bg-rose-600 rounded-xl hover:bg-rose-700 active:scale-95 transition shadow-xs"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Export Error Toast */}
      {exportError && (
        <div
          role="alert"
          className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber800 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <span>⚠️</span>
            <span>{exportError}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportError(null)}
            className="text-amber800 hover:text-amber950 font-bold px-2 py-0.5"
          >
            ✕
          </button>
        </div>
      )}

      {/* Record Content */}
      {!isLoading && record && (
        <div className="space-y-6 animate-fade-in">
          {/* Patient Meta Banner */}
          <PatientMetaBanner
            patient={record.patient}
            recordNumber={record.recordNumber}
            createdAt={record.createdAt}
          />

          {/* S-O-A-P Section Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <SoapSubjectiveCard subjective={record.subjective} />
            <SoapObjectiveCard objective={record.objective} />
            <SoapAssessmentCard assessment={record.assessment} />
            <SoapPlanCard plan={record.plan} />
          </div>

          {/* Integrity Seal Card */}
          <IntegritySealCard
            digitalSignatureSha256={record.digitalSignatureSha256}
            verificationQrUrl={record.verificationQrUrl}
            legalDisclaimer={record.legalDisclaimer}
          />

          {/* Action Toolbar */}
          <SoapActionToolbar
            record={record}
            onExport={handleExport}
            isExporting={isExporting}
          />
        </div>
      )}

      {/* Export Modal */}
      {exportedDoc && (
        <SoapExportModal
          document={exportedDoc}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
}
