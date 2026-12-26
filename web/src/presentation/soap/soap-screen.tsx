'use client';

import { useState, type FormEvent } from 'react';
import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import type { ISoapRepository } from '@/domain/repositories/soap-repository';
import type { SoapGroupTarget } from '@/domain/entities/soap-group';
import { SoapHeader } from './soap-header';
import { SoapExportModal } from './soap-export-modal';
import { SoapGroupsPanel } from './soap-groups-panel';
import { SoapGroupChoiceDialog } from './soap-group-choice-dialog';
import { useSoapGroups } from './use-soap-groups';
import { useSoapScreen } from './use-soap-screen';
import { SoapEmptyState, SoapRecordContent } from './soap-screen-sections';
import { SoapGroupRecordDetail } from './soap-group-record-detail';
import { SoapCreatePanel, SoapTabBar, type SoapTab } from './soap-create-panel';
import './soap-screen.css';
import './soap-readable.css';

export interface SoapScreenProps {
  repository?: ISoapRepository;
  initialCoords?: { latitude: number; longitude: number };
  className?: string;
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
    isHistoryLoading,
    manualNote, setManualNote,
    loadRecord, refreshHistoryList, refreshCurrentRecord, setRecord, handleExport,
  } = useSoapScreen({ repository, initialCoords });
  const soapGroups = useSoapGroups();
  // Permintaan buat catatan yang menunggu pilihan grup. note kosong = dari data pasien.
  const [pendingCreate, setPendingCreate] = useState<{ note?: string } | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);
  const [tab, setTab] = useState<SoapTab>('latest');
  // null = ikuti keadaan: terbuka selama belum ada catatan, tertutup bila sudah ada.
  const [createOverride, setCreateOverride] = useState<boolean | null>(null);
  const [groupsDirty, setGroupsDirty] = useState(false);
  const createOpen = createOverride ?? !record;

  function selectTab(next: SoapTab) {
    setTab(next);
    if (next === 'latest' && groupsDirty) {
      setGroupsDirty(false);
      void refreshCurrentRecord();
    }
  }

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

      <SoapTabBar
        tab={tab}
        groupCount={soapGroups.groups.length}
        createOpen={createOpen}
        onSelect={selectTab}
        onToggleCreate={() => setCreateOverride(!createOpen)}
      />

      {createOpen && (
        <SoapCreatePanel
          busy={isLoading || isCreating}
          manualNote={manualNote}
          onNoteChange={setManualNote}
          onFromData={() => setPendingCreate({})}
          onManualSubmit={handleManualSubmit}
        />
      )}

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

      {tab === 'groups' && (
        <SoapGroupsPanel
          groups={soapGroups}
          renderRecordDetail={(recordId) => (
            <SoapGroupRecordDetail
              recordId={recordId}
              onExport={(id) => void handleExport(id)}
              isExporting={isExporting}
              onChanged={() => setGroupsDirty(true)}
            />
          )}
        />
      )}

      {tab === 'latest' && isLoading && <LoadingSkeleton variant="page" label="Menyiapkan catatan Anda" />}

      {tab === 'latest' && !isLoading && errorMessage && <SoapLoadErrorAlert message={errorMessage} onRetry={() => void loadRecord()} />}

      {exportError && <SoapExportErrorBanner message={exportError} onDismiss={() => setExportError(null)} />}

      {tab === 'latest' && !isLoading && !errorMessage && !record && (
        <SoapEmptyState requestedConsultationId={requestedConsultationId} activeJourney={activeJourney} onSaved={(saved) => { setRecord(saved); void refreshHistoryList(); }} />
      )}

      {tab === 'latest' && !isLoading && record && (
        <SoapRecordContent record={record} onExport={() => void handleExport()} isExporting={isExporting} onRecordUpdated={setRecord} />
      )}

      {exportedDoc && <SoapExportModal document={exportedDoc} isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />}

    </div>
  );
}
