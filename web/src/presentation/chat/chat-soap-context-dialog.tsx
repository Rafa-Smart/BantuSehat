'use client';

import { useEffect, useId, useState } from 'react';
import type { SoapGroup, SoapGroupList, SoapGroupRecord } from '@/domain/entities/soap-group';
import { SOAP_GROUPS_CHAT_LIMIT } from '@/domain/entities/soap-group';
import {
  isRecordInSelectedGroup,
  SOAP_RECORDS_CHAT_LIMIT,
  type SoapChatSelection,
} from '@/domain/soap/soap-chat-selection';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

export interface ChatSoapContextDialogProps {
  list: SoapGroupList;
  selection: SoapChatSelection;
  coveredCount: number;
  isLoading: boolean;
  loadFailed: boolean;
  onToggleGroup: (groupId: string) => void;
  onToggleRecord: (recordId: string) => void;
  onClear: () => void;
  onClose: () => void;
}

function formatRecordDate(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Popup pilihan konteks SOAP: grup yang bisa dibuka (berisi rekam) dan rekam tanpa grup, semuanya dengan checkbox. */
export function ChatSoapContextDialog({
  list,
  selection,
  coveredCount,
  isLoading,
  loadFailed,
  onToggleGroup,
  onToggleRecord,
  onClear,
  onClose,
}: ChatSoapContextDialogProps) {
  const titleId = useId();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const hasAny = list.groups.length > 0 || list.ungrouped.length > 0;
  const selectedGroups = selection.groupIds.length;
  const selectedLooseRecords = selection.recordIds.length;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggleExpanded = (groupId: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/45 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[24px] bg-[#f8fbfc] shadow-[0_24px_70px_rgba(11,64,87,0.22)] sm:rounded-[24px]"
      >
        <header className="flex items-start justify-between gap-3 border-b border-[#dcebf0] p-5">
          <div>
            <h2 id={titleId} className="font-bold text-[#153746]">Konteks SOAP untuk AI</h2>
            <p className="mt-1 text-xs text-[#57717d]">
              Pilih grup atau catatan yang dibaca AI pada pesan berikutnya. Buka grup untuk memilih catatan di dalamnya.
            </p>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 rounded-xl px-3 py-2 text-sm font-semibold text-[#17495c] hover:bg-[#eaf5f7]">
            Tutup
          </button>
        </header>

        <div className="flex items-center justify-between gap-3 border-b border-[#dcebf0] bg-white px-5 py-2.5">
          <p className="text-xs text-[#4b6470]" aria-live="polite">
            {coveredCount === 0
              ? 'Belum ada yang dipilih. AI menjawab tanpa riwayat SOAP.'
              : `${coveredCount} catatan dibaca AI · ${selectedGroups}/${SOAP_GROUPS_CHAT_LIMIT} grup · ${selectedLooseRecords}/${SOAP_RECORDS_CHAT_LIMIT} catatan tunggal`}
          </p>
          <button
            type="button"
            onClick={onClear}
            disabled={selection.groupIds.length === 0 && selection.recordIds.length === 0}
            className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-[#17495c] hover:bg-[#eaf5f7] disabled:opacity-40"
          >
            Hapus pilihan
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {isLoading ? (
            <LoadingSkeleton variant="list" label="Memuat grup catatan" />
          ) : loadFailed ? (
            <p role="alert" className="py-8 text-center text-sm text-rose-700">Grup catatan belum bisa dimuat. Coba buka lagi.</p>
          ) : !hasAny ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Belum ada catatan SOAP. Buat catatan di menu Catatan agar bisa dibaca AI.
            </p>
          ) : (
            <>
              {list.groups.map((group) => (
                <GroupSection
                  key={group.id}
                  group={group}
                  list={list}
                  selection={selection}
                  isOpen={expanded.has(group.id)}
                  onToggleOpen={() => toggleExpanded(group.id)}
                  onToggleGroup={() => onToggleGroup(group.id)}
                  onToggleRecord={onToggleRecord}
                />
              ))}
              {list.ungrouped.length > 0 && (
                <section aria-label="Catatan tanpa grup" className="rounded-2xl border border-[#dcebf0] bg-white p-3">
                  <h3 className="px-1 text-xs font-bold uppercase tracking-wide text-[#57717d]">Catatan tanpa grup</h3>
                  <ul className="mt-2 space-y-1">
                    {list.ungrouped.map((record) => (
                      <RecordRow
                        key={record.recordId}
                        record={record}
                        checked={selection.recordIds.includes(record.recordId)}
                        disabled={false}
                        onToggle={() => onToggleRecord(record.recordId)}
                      />
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        <footer className="flex justify-end border-t border-[#dcebf0] bg-white p-4">
          <button type="button" onClick={onClose} className="rounded-xl bg-[#0b4057] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#14566f]">
            Selesai
          </button>
        </footer>
      </section>
    </div>
  );
}

interface GroupSectionProps {
  group: SoapGroup;
  list: SoapGroupList;
  selection: SoapChatSelection;
  isOpen: boolean;
  onToggleOpen: () => void;
  onToggleGroup: () => void;
  onToggleRecord: (recordId: string) => void;
}

function GroupSection({ group, list, selection, isOpen, onToggleOpen, onToggleGroup, onToggleRecord }: GroupSectionProps) {
  const groupChecked = selection.groupIds.includes(group.id);
  const panelId = `soap-group-panel-${group.id}`;
  return (
    <section className="overflow-hidden rounded-2xl border border-[#dcebf0] bg-white">
      <div className="flex items-center gap-2 p-3">
        <input
          type="checkbox"
          aria-label={`Pakai grup ${group.name}`}
          checked={groupChecked}
          onChange={onToggleGroup}
          className="h-5 w-5 shrink-0 accent-[#0b4057]"
        />
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          aria-controls={panelId}
          className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-1 py-1 text-left hover:bg-[#f0f8fa]"
        >
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[#153746]">{group.name}</span>
            <span className="block text-xs text-[#57717d]">{group.records.length} catatan</span>
          </span>
          <span aria-hidden="true" className={`text-[#57717d] transition-transform ${isOpen ? 'rotate-180' : ''}`}>▾</span>
        </button>
      </div>
      {isOpen && (
        <ul id={panelId} className="space-y-1 border-t border-[#dcebf0] bg-[#fbfdfe] p-2">
          {group.records.length === 0 ? (
            <li className="px-2 py-2 text-xs text-slate-500">Belum ada catatan di grup ini.</li>
          ) : (
            group.records.map((record) => {
              const inGroup = isRecordInSelectedGroup(selection, list, record.recordId);
              return (
                <RecordRow
                  key={record.recordId}
                  record={record}
                  checked={inGroup || selection.recordIds.includes(record.recordId)}
                  disabled={groupChecked}
                  note={groupChecked ? 'ikut grup' : undefined}
                  onToggle={() => onToggleRecord(record.recordId)}
                />
              );
            })
          )}
        </ul>
      )}
    </section>
  );
}

interface RecordRowProps {
  record: SoapGroupRecord;
  checked: boolean;
  disabled: boolean;
  note?: string;
  onToggle: () => void;
}

function RecordRow({ record, checked, disabled, note, onToggle }: RecordRowProps) {
  return (
    <li>
      <label className={`flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2 hover:bg-[#f0f8fa] ${disabled ? 'opacity-60' : ''}`}>
        <input
          type="checkbox"
          aria-label={`Pilih catatan ${record.title}`}
          checked={checked}
          disabled={disabled}
          onChange={onToggle}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[#0b4057]"
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-[#153746]">{record.title}</span>
          <span className="block text-xs text-[#57717d]">
            {formatRecordDate(record.createdAt)} · {record.recordNumber}
            {note ? ` · ${note}` : ''}
          </span>
        </span>
      </label>
    </li>
  );
}
