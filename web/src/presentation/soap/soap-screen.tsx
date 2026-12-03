'use client';

import {
  loadSoapHistoryRecord,
  loadSoapHistoryRecords,
  recordLastSoapDate,
} from '@/data/soap/soap-history-client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  buildJourneySummaryText,
  buildScreeningReturnHref,
  type ClinicalJourney,
} from '@/domain/entities/clinical-journey';
import { useActiveJourney } from '@/presentation/journey/use-active-journey';
import type { ExportedDocument, SoapRecord } from '@/domain/entities/soap';
import { parseSoapPreviewResponse } from '@/data/soap/soap-mappers';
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
import { ScreeningRepositoryImpl } from '@/data/screening/screening-repository-impl';
import { ScreeningHandshakeCard } from '@/presentation/screening/components/screening-handshake-card';

export function SoapJourneyContextCard({ journey }: { journey: ClinicalJourney }) {
  const returnHref = buildScreeningReturnHref(journey);
  const summary = buildJourneySummaryText(journey);

  return (
    <section
      aria-label="Konteks perjalanan aktif"
      className="rounded-2xl border border-teal-200 bg-teal-50/75 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-extrabold text-teal-900">
          Konteks Perjalanan Aktif
        </p>
        <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
          {summary}
        </p>
      </div>
      <div className="flex flex-wrap gap-2 shrink-0">
        {journey.screening && (
          <Link
            href={returnHref}
            className="min-h-11 inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-white hover:bg-teal-100/70 border border-teal-300 text-teal-900 text-xs font-bold transition-colors"
          >
            &larr; Kembali ke Hasil Skrining
          </Link>
        )}
        <Link
          href={`/app/chat?journey=${encodeURIComponent(journey.id)}`}
          className="min-h-11 inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors"
        >
          Diskusikan di Chat AI
        </Link>
      </div>
    </section>
  );
}

export interface SoapScreenProps {
  repository?: ISoapRepository;
  initialCoords?: { latitude: number; longitude: number };
  className?: string;
}

interface SoapHistoryItem {
  record_id: string;
  record_number: string;
  created_at: string;
  consultation_id?: string | null;
  chief_complaint: string;
  clinical_summary: string;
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
  const searchParams = useSearchParams();
  const requestedConsultationId = searchParams?.get('consultation_id') ?? undefined;
  const activeJourney = useActiveJourney();
  const hasSoapSource = Boolean(
    requestedConsultationId ||
      activeJourney?.chatConsultationId ||
      activeJourney?.screening ||
      activeJourney?.scans.length,
  );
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
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [soapHistory, setSoapHistory] = useState<SoapHistoryItem[]>([]);
  const [manualNote, setManualNote] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  // Doctor Handshake (QR / PIN) State (Paritas Mobile SoapRmeScreen)
  const screeningRepo = useMemo(() => new ScreeningRepositoryImpl(), []);
  const [isCreatingHandshake, setIsCreatingHandshake] = useState(false);
  const [handshakeError, setHandshakeError] = useState<string | null>(null);
  const [copiedHandshakeId, setCopiedHandshakeId] = useState(false);
  const [handshakeSession, setHandshakeSession] = useState<{
    handshakeId: string;
    pin: string;
    expiresAt: string;
    webReviewUrl?: string;
  } | null>(null);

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

  const refreshHistoryList = useCallback(async (): Promise<SoapHistoryItem[]> => {
    setIsHistoryLoading(true);
    setHistoryError(null);
    try {
      const items = (await loadSoapHistoryRecords()) as SoapHistoryItem[];
      setSoapHistory(items);
      return items;
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Riwayat SOAP belum dapat dimuat.');
      return [];
    } finally {
      setIsHistoryLoading(false);
    }
  }, []);

  const loadRecord = useCallback(async (noteOverride?: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await previewUseCase.execute({
        consultationId: requestedConsultationId ?? activeJourney?.chatConsultationId,
        labRecordIds: activeJourney?.scans.find((scan) => scan.tab === 'lab')?.recordIds.slice(),
        skinRecordIds: activeJourney?.scans.find((scan) => scan.tab === 'derma')?.recordIds.slice(),
        woundRecordIds: activeJourney?.scans.find((scan) => scan.tab === 'wound')?.recordIds.slice(),
        latitude: coords.latitude,
        longitude: coords.longitude,
        manualNote: noteOverride?.trim() || undefined,
      });
      setRecord(res);
      recordLastSoapDate(res.createdAt);
      void refreshHistoryList();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal memuat catatan rekam medis SOAP. Silakan coba beberapa saat lagi.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [previewUseCase, coords.latitude, coords.longitude, activeJourney, requestedConsultationId, refreshHistoryList]);

  useEffect(() => {
    let isCancelled = false;
    const timer = setTimeout(() => {
      if (isCancelled) return;
      void (async () => {
        const items = await refreshHistoryList();
        if (isCancelled) return;
        if (requestedConsultationId) {
          await loadRecord();
          return;
        }
        if (items.length > 0 && items[0]) {
          try {
            const latest = parseSoapPreviewResponse(await loadSoapHistoryRecord(items[0].record_id));
            if (!isCancelled) {
              setRecord(latest);
              recordLastSoapDate(latest.createdAt);
            }
          } catch {
            if (!isCancelled && hasSoapSource) {
              await loadRecord();
            }
          }
          return;
        }
        if (hasSoapSource) {
          await loadRecord();
        }
      })();
    }, 0);
    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [loadRecord, hasSoapSource, requestedConsultationId, refreshHistoryList]);

  const handleSaveManualNote = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = manualNote.trim();
    if (!trimmed || isSavingNote) return;
    setIsSavingNote(true);
    try {
      await loadRecord(trimmed);
      setManualNote('');
    } finally {
      setIsSavingNote(false);
    }
  };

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

  const openSoapHistory = async () => {
    setIsHistoryOpen(true);
    await refreshHistoryList();
  };

  const openSavedSoapRecord = async (recordId: string) => {
    setIsHistoryLoading(true);
    setHistoryError(null);
    try {
      setRecord(parseSoapPreviewResponse(await loadSoapHistoryRecord(recordId)));
      setIsHistoryOpen(false);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Dokumen SOAP ini belum dapat dibuka.');
    } finally {
      setIsHistoryLoading(false);
    }
  };

  return (
    <div className={`w-full max-w-6xl mx-auto px-0 sm:px-4 md:px-6 py-4 md:py-8 pb-20 space-y-7 ${className}`}>
      {/* Header */}
      <SoapHeader
        isLoading={isLoading}
        onRefresh={() => void loadRecord()}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-text-muted">
          Setiap penyusunan atau catatan baru otomatis disimpan ke <strong>Riwayat SOAP</strong> tanpa menimpa catatan lama.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void loadRecord()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-teal-800 disabled:opacity-50"
          >
            + Susun SOAP Baru dari Semua Data
          </button>
          <button
            type="button"
            onClick={openSoapHistory}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2 text-xs font-bold text-navy-800 shadow-xs hover:bg-sky-50"
          >
            <span aria-hidden="true">◷</span> Riwayat SOAP ({soapHistory.length})
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSaveManualNote}
        className="rounded-2xl border border-sky-200 bg-white p-4 shadow-xs space-y-3"
      >
        <label htmlFor="soap-manual-note" className="block text-xs font-extrabold text-navy-900">
          Tambah Catatan Keluhan / Observasi Baru ke Riwayat SOAP
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <textarea
            id="soap-manual-note"
            rows={2}
            maxLength={2000}
            value={manualNote}
            onChange={(event) => setManualNote(event.target.value)}
            placeholder="Contoh: Hari ini pusing berkurang, suhu pagi 36.9 C, obat diminum setelah makan…"
            className="flex-1 rounded-xl border border-sky-200 bg-sky-50/40 p-3 text-sm text-navy-900 outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={isSavingNote || isLoading || !manualNote.trim()}
            className="min-h-11 shrink-0 rounded-xl bg-navy-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50"
          >
            {isSavingNote ? 'Menyimpan…' : 'Simpan ke Riwayat SOAP'}
          </button>
        </div>
      </form>

      {soapHistory.length > 0 && (
        <section aria-label="Daftar riwayat SOAP" className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-navy-900">
              Riwayat Catatan SOAP Tersimpan ({soapHistory.length})
            </h2>
            <span className="text-[11px] text-text-muted">Klik untuk melihat catatan lama tanpa menghapus yang baru</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {soapHistory.slice(0, 6).map((item) => {
              const isSelected = record?.recordId === item.record_id;
              return (
                <button
                  key={item.record_id}
                  type="button"
                  onClick={() => void openSavedSoapRecord(item.record_id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? 'border-teal-500 bg-teal-50/70 ring-1 ring-teal-500'
                      : 'border-slate-200 hover:border-sky-400 hover:bg-sky-50/50'
                  }`}
                >
                  <span className="block truncate text-xs font-bold text-navy-900">
                    {item.chief_complaint || 'Ringkasan konsultasi'}
                  </span>
                  <span className="mt-1 block text-[11px] text-slate-600">
                    {new Date(item.created_at).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}{' '}
                    ·{' '}
                    {new Date(item.created_at).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {activeJourney && (activeJourney.screening || activeJourney.scans.length > 0) && (
        <SoapJourneyContextCard journey={activeJourney} />
      )}

      {/* Loading State */}
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="p-12 text-center bg-surface-pure border border-sky-200 rounded-3xl shadow-xs"
        >
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 font-mono text-xl animate-spin mb-3">
            ↻
          </div>
          <h3 className="text-sm font-bold text-navy-900">
            Menyusun Catatan Medis S-O-A-P…
          </h3>
          <p className="text-xs text-text-muted mt-1">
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
            onClick={() => void loadRecord()}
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
          className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-800 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <span>⚠️</span>
            <span>{exportError}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportError(null)}
            className="text-amber-800 hover:text-amber-950 font-bold px-2 py-0.5"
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

          {/* Bagikan ke Dokter (QR / PIN Handshake — Paritas Mobile SoapRmeScreen) */}
          <section
            aria-label="Bagikan ringkasan SOAP ke dokter"
            className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-navy-800">
                  Bagikan ke Dokter (Doctor Handshake QR / PIN)
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  Buat sesi 10 menit dengan PIN 4-digit agar dokter dapat membuka lembar SOAP ini langsung di portal /periksa tanpa login.
                </p>
              </div>
              <button
                type="button"
                disabled={isCreatingHandshake}
                onClick={async () => {
                  setIsCreatingHandshake(true);
                  setHandshakeError(null);
                  try {
                    const data = await screeningRepo.createHandshakeSession({
                      record_number: record.recordNumber,
                      patient: record.patient,
                      subjective: record.subjective,
                      objective: record.objective,
                      assessment: record.assessment,
                      plan: record.plan,
                    });
                    setHandshakeSession(data);
                  } catch (err) {
                    setHandshakeError(
                      err instanceof Error
                        ? err.message
                        : 'Gagal membuat sesi Doctor Handshake.',
                    );
                  } finally {
                    setIsCreatingHandshake(false);
                  }
                }}
                className="inline-flex items-center justify-center min-h-11 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
              >
                {isCreatingHandshake ? 'Membuat PIN...' : 'Buat PIN / Sesi Dokter'}
              </button>
            </div>

            {handshakeError && !handshakeSession && (
              <p role="alert" className="text-xs font-semibold text-rose-700">
                {handshakeError}
              </p>
            )}

            {handshakeSession && (
              <ScreeningHandshakeCard
                handshakeSession={handshakeSession}
                copiedSessionId={copiedHandshakeId}
                handshakeError={handshakeError}
                onCopySessionId={(id) => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    void navigator.clipboard.writeText(id);
                  }
                  setCopiedHandshakeId(true);
                  setTimeout(() => setCopiedHandshakeId(false), 2500);
                }}
              />
            )}
          </section>
        </div>
      )}

      {!isLoading && !record && !errorMessage && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <h2 className="font-bold text-slate-900">Belum ada catatan SOAP aktif</h2>
          <p className="mt-2 text-sm text-slate-600">SOAP disusun dari konsultasi, skrining, atau hasil pemindaian yang tersimpan pada akun Anda.</p>
          <button type="button" onClick={() => void loadRecord()} className="mt-4 min-h-11 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800">Buat dari data tersimpan</button>
        </section>
      )}

      {/* Export Modal */}
      {exportedDoc && (
        <SoapExportModal
          document={exportedDoc}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
        />
      )}

      {isHistoryOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="soap-history-title" className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <div><h2 id="soap-history-title" className="font-bold text-slate-900">Riwayat SOAP</h2><p className="text-xs text-slate-500">Dokumen tersimpan pada akun Anda</p></div>
              <button type="button" onClick={() => setIsHistoryOpen(false)} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Tutup</button>
            </div>
            <div className="max-h-[70dvh] space-y-2 overflow-y-auto p-4">
              {isHistoryLoading ? <div role="status" className="py-10 text-center text-sm text-slate-500">Memuat dokumen SOAP…</div> : historyError ? <p role="alert" className="py-8 text-center text-sm text-rose-700">{historyError}</p> : soapHistory.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Belum ada dokumen SOAP tersimpan. Buat dari chat atau konsultasi terlebih dahulu.</p> : soapHistory.map((item) => (
                <button key={item.record_id} type="button" onClick={() => void openSavedSoapRecord(item.record_id)} className="w-full rounded-xl border border-slate-200 p-3 text-left hover:border-sky-400 hover:bg-sky-50">
                  <span className="block break-words text-sm font-semibold text-slate-800">{item.chief_complaint || 'Ringkasan konsultasi'}</span>
                  <span className="mt-1 block text-xs text-slate-600">{new Date(item.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} · {new Date(item.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="mt-1 block break-words text-xs text-slate-500">{item.clinical_summary || item.record_number}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
