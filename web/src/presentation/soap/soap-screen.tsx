'use client';

import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import Link from 'next/link';
import { type ClinicalJourney } from '@/domain/entities/clinical-journey';
import { buildJourneySummaryText, buildScreeningReturnHref } from '@/domain/entities/clinical-journey-views';
import type { ISoapRepository } from '@/domain/repositories/soap-repository';
import { SoapHeader } from './soap-header';
import { SoapExportModal } from './soap-export-modal';
import { SoapGroupsPanel } from './soap-groups-panel';
import { useSoapScreen } from './use-soap-screen';
import { SoapHistoryPreview, SoapHistoryDialog, SoapEmptyState, SoapRecordContent } from './soap-screen-sections';
import './soap-screen.css';

export interface SoapScreenProps {
  repository?: ISoapRepository;
  initialCoords?: { latitude: number; longitude: number };
  className?: string;
}

export function SoapJourneyContextCard({ journey }: { journey: ClinicalJourney }) {
  const returnHref = buildScreeningReturnHref(journey);
  const summary = buildJourneySummaryText(journey);
  return (
    <section aria-label="Konteks perjalanan aktif" className="rounded-2xl border border-teal-200 bg-teal-50/75 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-extrabold text-teal-900">Konteks Perjalanan Aktif</p>
        <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">{summary}</p>
      </div>
      <div className="flex flex-wrap gap-2 shrink-0">
        {journey.screening && (
          <Link href={returnHref} className="min-h-11 inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-white hover:bg-teal-100/70 border border-teal-300 text-teal-900 text-xs font-bold transition-colors">
            &larr; Kembali ke Hasil Skrining
          </Link>
        )}
        <Link href={`/app/chat?journey=${encodeURIComponent(journey.id)}`} className="min-h-11 inline-flex items-center justify-center px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors">
          Diskusikan di Chat AI
        </Link>
      </div>
    </section>
  );
}

export function SoapScreen({ repository, initialCoords, className = '' }: SoapScreenProps) {
  const {
    requestedConsultationId, activeJourney, record, isLoading, errorMessage,
    isExporting, exportedDoc, isModalOpen, setIsModalOpen, exportError, setExportError,
    isHistoryOpen, setIsHistoryOpen, isHistoryLoading, historyError, soapHistory,
    manualNote, setManualNote, isSavingNote,
    loadRecord, refreshHistoryList, refreshCurrentRecord, setRecord, handleSaveManualNote, handleExport,
    openSoapHistory, openSavedSoapRecord,
  } = useSoapScreen({ repository, initialCoords });

  return (
    <div className={`soap-page ${className}`}>
      <SoapHeader isLoading={isLoading || isHistoryLoading} onRefresh={() => void refreshCurrentRecord()} />

      <div className="soap-actions-overview">
        <p className="text-xs text-text-muted">Setiap catatan baru disimpan di <strong>Riwayat Catatan</strong>. Catatan lama tidak akan hilang.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={isLoading} onClick={() => void loadRecord()} className="soap-primary-action inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-teal-800 disabled:opacity-50">
            + Buat Catatan Baru dari Data Saya
          </button>
          <button type="button" onClick={openSoapHistory} className="soap-history-action inline-flex min-h-11 items-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2 text-xs font-bold text-navy-800 shadow-xs hover:bg-sky-50">
            <span aria-hidden="true">◷</span> Riwayat Catatan ({soapHistory.length})
          </button>
        </div>
      </div>

      <form onSubmit={handleSaveManualNote} className="soap-manual-form rounded-2xl border border-sky-200 bg-white p-4 shadow-xs space-y-3">
        <label htmlFor="soap-manual-note" className="block text-xs font-extrabold text-navy-900">Tulis keluhan atau kondisi Anda hari ini</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <textarea id="soap-manual-note" rows={2} maxLength={2000} value={manualNote} onChange={(e) => setManualNote(e.target.value)} placeholder="Contoh: Hari ini pusing berkurang, suhu pagi 36.9 C, obat diminum setelah makan…" className="flex-1 rounded-xl border border-sky-200 bg-sky-50/40 p-3 text-sm text-navy-900 outline-none focus:border-sky-500" />
          <button type="submit" disabled={isSavingNote || isLoading || !manualNote.trim()} className="min-h-11 shrink-0 rounded-xl bg-navy-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50">
            {isSavingNote ? <><BusySkeleton /> Menyimpan…</> : 'Simpan Catatan'}
          </button>
        </div>
      </form>

      <SoapHistoryPreview soapHistory={soapHistory} selectedRecordId={record?.recordId} onSelectRecord={(id) => void openSavedSoapRecord(id)} />

      <SoapGroupsPanel />

      {activeJourney && (activeJourney.screening || activeJourney.scans.length > 0) && <SoapJourneyContextCard journey={activeJourney} />}

      {isLoading && <LoadingSkeleton variant="page" label="Menyiapkan catatan Anda" />}

      {!isLoading && errorMessage && (
        <div role="alert" className="p-6 bg-rose-50 border border-rose-200 rounded-3xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="text-rose-600 text-lg">⚠️</span>
            <div><h3 className="text-sm font-bold text-rose-900">Catatan belum bisa dimuat</h3><p className="text-xs text-rose-700 mt-0.5">{errorMessage}</p></div>
          </div>
          <button type="button" onClick={() => void loadRecord()} className="self-start sm:self-auto px-4 py-2 text-xs font-bold text-white bg-rose-600 rounded-xl hover:bg-rose-700 active:scale-95 transition shadow-xs">Coba Lagi</button>
        </div>
      )}

      {exportError && (
        <div role="alert" className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2"><span>⚠️</span><span>{exportError}</span></div>
          <button type="button" onClick={() => setExportError(null)} className="text-amber-800 hover:text-amber-950 font-bold px-2 py-0.5">✕</button>
        </div>
      )}

      {!isLoading && !errorMessage && !record && (
        <SoapEmptyState requestedConsultationId={requestedConsultationId} activeJourney={activeJourney} onSaved={(saved) => { setRecord(saved); void refreshHistoryList(); }} />
      )}

      {!isLoading && record && <SoapRecordContent record={record} onExport={handleExport} isExporting={isExporting} />}

      {exportedDoc && <SoapExportModal document={exportedDoc} isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />}

      <SoapHistoryDialog isOpen={isHistoryOpen} onClose={() => setIsHistoryOpen(false)} isHistoryLoading={isHistoryLoading} historyError={historyError} soapHistory={soapHistory} onSelectRecord={(id) => void openSavedSoapRecord(id)} />
    </div>
  );
}
