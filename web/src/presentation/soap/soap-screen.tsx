'use client';

import { useState, type FormEvent } from 'react';
import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import Link from 'next/link';
import { type ClinicalJourney } from '@/domain/entities/clinical-journey';
import { buildJourneySummaryText, buildScreeningReturnHref } from '@/domain/entities/clinical-journey-views';
import type { ISoapRepository } from '@/domain/repositories/soap-repository';
import type { SoapGroupTarget } from '@/domain/entities/soap-group';
import { SoapHeader } from './soap-header';
import { SoapExportModal } from './soap-export-modal';
import { SoapGroupsPanel } from './soap-groups-panel';
import { SoapGroupChoiceDialog } from './soap-group-choice-dialog';
import { useSoapGroups } from './use-soap-groups';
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

function SoapLoadErrorAlert({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="p-6 bg-rose-50 border border-rose-200 rounded-3xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="text-rose-600 text-lg">⚠️</span>
        <div><h3 className="text-sm font-bold text-rose-900">Catatan belum bisa dimuat</h3><p className="text-xs text-rose-700 mt-0.5">{message}</p></div>
      </div>
      <button type="button" onClick={onRetry} className="self-start sm:self-auto px-4 py-2 text-xs font-bold text-white bg-rose-600 rounded-xl hover:bg-rose-700 active:scale-95 transition shadow-xs">Coba Lagi</button>
    </div>
  );
}

function SoapExportErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div role="alert" className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-800 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2"><span>⚠️</span><span>{message}</span></div>
      <button type="button" onClick={onDismiss} className="text-amber-800 hover:text-amber-950 font-bold px-2 py-0.5">✕</button>
    </div>
  );
}

export function SoapScreen({ repository, initialCoords, className = '' }: SoapScreenProps) {
  const {
    requestedConsultationId, activeJourney, record, isLoading, errorMessage,
    isExporting, exportedDoc, isModalOpen, setIsModalOpen, exportError, setExportError,
    isHistoryOpen, setIsHistoryOpen, isHistoryLoading, historyError, soapHistory,
    manualNote, setManualNote,
    loadRecord, refreshHistoryList, refreshCurrentRecord, setRecord, handleExport,
    openSoapHistory, openSavedSoapRecord,
  } = useSoapScreen({ repository, initialCoords });
  const soapGroups = useSoapGroups();
  // Permintaan buat catatan yang menunggu pilihan grup. note kosong = dari data pasien.
  const [pendingCreate, setPendingCreate] = useState<{ note?: string } | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = manualNote.trim();
    if (note) setPendingCreate({ note });
  }

  // Muat catatan dulu, lalu masukkan ke grup yang dipilih. Catatan tetap tersimpan bila pindah grup gagal.
  async function confirmCreate(target: SoapGroupTarget) {
    if (!pendingCreate) return;
    const note = pendingCreate.note;
    setIsCreating(true);
    setGroupError(null);
    try {
      const created = await loadRecord(note);
      setPendingCreate(null);
      if (!created) return;
      if (note) setManualNote('');
      if (target.kind !== 'none') {
        const moved = await soapGroups.moveRecord(created.recordId, target);
        if (!moved) setGroupError(soapGroups.errorMessage ?? 'Catatan tersimpan, tetapi belum masuk grup. Pindahkan dari bagian Grup Catatan.');
      } else {
        await soapGroups.reload();
      }
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className={`soap-page ${className}`}>
      <SoapHeader isLoading={isLoading || isHistoryLoading} onRefresh={() => void refreshCurrentRecord()} />

      <section aria-labelledby="soap-create-heading" className="soap-create-card rounded-2xl border border-sky-200 bg-white p-4 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="soap-create-heading" className="text-sm font-extrabold text-navy-900">Buat catatan SOAP baru</h2>
            <p className="mt-1 text-xs text-slate-600">Pilih cara membuatnya. Sebelum disimpan, Anda memilih apakah catatan masuk ke grup atau berdiri sendiri.</p>
          </div>
          <button
            type="button"
            onClick={openSoapHistory}
            className="soap-history-action inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2 text-xs font-bold text-navy-800 hover:bg-sky-50"
          >
            <span aria-hidden="true">◷</span> Riwayat Catatan ({soapHistory.length})
          </button>
        </div>

        <button
          type="button"
          disabled={isLoading || isCreating}
          onClick={() => setPendingCreate({})}
          className="soap-primary-action flex min-h-11 w-full flex-col items-start rounded-xl bg-teal-700 px-4 py-3 text-left text-white shadow-xs hover:bg-teal-800 disabled:opacity-50"
        >
          <span className="text-sm font-bold">Buat dari data saya</span>
          <span className="text-[11px] opacity-90">Mengambil data dari chat, skrining, pindai, dan lab yang sudah ada.</span>
        </button>

        <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400" aria-hidden="true">
          <span className="h-px flex-1 bg-sky-100" />atau tulis sendiri<span className="h-px flex-1 bg-sky-100" />
        </div>

        <form onSubmit={handleManualSubmit} className="soap-manual-form space-y-2">
          <label htmlFor="soap-manual-note" className="block text-xs font-bold text-navy-900">Tulis keluhan atau kondisi Anda hari ini</label>
          <textarea
            id="soap-manual-note"
            rows={3}
            maxLength={2000}
            value={manualNote}
            onChange={(e) => setManualNote(e.target.value)}
            placeholder="Contoh: Hari ini pusing berkurang, suhu pagi 36.9 C, obat diminum setelah makan…"
            className="w-full rounded-xl border border-sky-200 bg-sky-50/40 p-3 text-sm text-navy-900 outline-none focus:border-sky-500"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isLoading || isCreating || !manualNote.trim()}
              className="min-h-11 rounded-xl bg-navy-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50"
            >
              Lanjut pilih grup
            </button>
          </div>
        </form>
      </section>

      {groupError && (
        <div role="alert" className="flex items-start justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <span>⚠️ {groupError}</span>
          <button type="button" onClick={() => setGroupError(null)} className="px-2 font-bold text-amber-900">✕</button>
        </div>
      )}

      {pendingCreate && (
        <SoapGroupChoiceDialog
          title={pendingCreate.note ? 'Simpan catatan ini ke grup?' : 'Buat catatan dari data Anda'}
          description={pendingCreate.note
            ? 'Catatan dari tulisan Anda akan disimpan sebagai catatan SOAP baru.'
            : 'Catatan baru dibuat dari data kesehatan Anda yang sudah tersimpan di aplikasi.'}
          confirmLabel={pendingCreate.note ? 'Simpan catatan' : 'Buat catatan'}
          groups={soapGroups.groups}
          busy={isCreating}
          onConfirm={(target) => void confirmCreate(target)}
          onClose={() => setPendingCreate(null)}
        />
      )}

      <SoapHistoryPreview soapHistory={soapHistory} selectedRecordId={record?.recordId} onSelectRecord={(id) => void openSavedSoapRecord(id)} />

      <SoapGroupsPanel groups={soapGroups} />

      {activeJourney && (activeJourney.screening || activeJourney.scans.length > 0) && <SoapJourneyContextCard journey={activeJourney} />}

      {isLoading && <LoadingSkeleton variant="page" label="Menyiapkan catatan Anda" />}

      {!isLoading && errorMessage && <SoapLoadErrorAlert message={errorMessage} onRetry={() => void loadRecord()} />}

      {exportError && <SoapExportErrorBanner message={exportError} onDismiss={() => setExportError(null)} />}

      {!isLoading && !errorMessage && !record && (
        <SoapEmptyState requestedConsultationId={requestedConsultationId} activeJourney={activeJourney} onSaved={(saved) => { setRecord(saved); void refreshHistoryList(); }} />
      )}

      {!isLoading && record && <SoapRecordContent record={record} onExport={handleExport} isExporting={isExporting} />}

      {exportedDoc && <SoapExportModal document={exportedDoc} isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />}

      <SoapHistoryDialog isOpen={isHistoryOpen} onClose={() => setIsHistoryOpen(false)} isHistoryLoading={isHistoryLoading} historyError={historyError} soapHistory={soapHistory} onSelectRecord={(id) => void openSavedSoapRecord(id)} />
    </div>
  );
}
