'use client';

import { useState, type ReactNode } from 'react';
import type { SoapGroup, SoapGroupTarget } from '@/domain/entities/soap-group';
import { SoapGroupRecordRow } from './soap-group-record-row';

export interface SoapGroupCardProps {
  group: SoapGroup;
  /** Semua grup, dipakai sebagai tujuan pindah rekam. */
  allGroups: SoapGroup[];
  onRename: (groupId: string, name: string) => Promise<boolean>;
  onRenameRecord: (recordId: string, title: string) => Promise<boolean>;
  onMoveRecord: (recordId: string, target: SoapGroupTarget) => Promise<boolean>;
  onDeleteRecord: (recordId: string) => Promise<boolean>;
  onDeleteGroup: (groupId: string) => Promise<boolean>;
  renderRecordDetail?: (recordId: string) => ReactNode;
}

/** Satu grup beserta rekamnya: nama grup bisa diubah, rekam bisa dipindah. */
export function SoapGroupCard({ group, allGroups, onRename, onRenameRecord, onMoveRecord, onDeleteRecord, onDeleteGroup, renderRecordDetail }: SoapGroupCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(group.name);
  const [isBusy, setIsBusy] = useState(false);

  // Rekam di grup ini tidak boleh dipindah ke grup yang sama.
  const targets = allGroups.filter((candidate) => candidate.id !== group.id);

  async function saveName() {
    setIsBusy(true);
    const ok = await onRename(group.id, draftName);
    setIsBusy(false);
    if (ok) setIsEditing(false);
  }

  async function deleteGroup() {
    const note = group.records.length > 0 ? ' Catatan di dalamnya tidak dihapus dan kembali ke "Belum dikelompokkan".' : '';
    if (!window.confirm(`Hapus grup "${group.name}"?${note}`)) return;
    setIsBusy(true);
    await onDeleteGroup(group.id);
    setIsBusy(false);
  }

  return (
    <article aria-label={`Grup ${group.name}`} className="rounded-2xl border border-sky-200 bg-white p-4 shadow-xs space-y-3">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        {isEditing ? (
          <div className="flex flex-1 gap-2">
            <input
              aria-label="Nama grup"
              value={draftName}
              maxLength={80}
              onChange={(event) => setDraftName(event.target.value)}
              className="min-h-11 flex-1 rounded-xl border border-sky-200 px-3 py-2 text-sm font-bold text-navy-900 outline-none focus:border-sky-500"
            />
            <button type="button" disabled={isBusy} onClick={() => void saveName()} className="min-h-11 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50">
              Simpan
            </button>
            <button type="button" disabled={isBusy} onClick={() => { setDraftName(group.name); setIsEditing(false); }} className="min-h-11 rounded-xl border border-sky-200 px-4 py-2 text-xs font-bold text-navy-800">
              Batal
            </button>
          </div>
        ) : (
          <>
            <h3 className="text-sm font-extrabold text-navy-900">
              {group.name} <span className="text-xs font-semibold text-text-muted">({group.records.length} catatan)</span>
            </h3>
            <button type="button" onClick={() => setIsEditing(true)} className="min-h-11 self-start sm:self-auto px-2 text-xs font-bold text-sky-800 hover:underline">
              Ganti nama grup
            </button>
            <button type="button" disabled={isBusy} onClick={() => void deleteGroup()} className="min-h-11 self-start sm:self-auto px-2 text-xs font-bold text-rose-700 hover:underline disabled:opacity-50">
              Hapus grup
            </button>
          </>
        )}
      </header>

      {group.records.length === 0 ? (
        <p className="text-xs text-text-muted">Belum ada catatan di grup ini.</p>
      ) : (
        <ul className="space-y-2">
          {group.records.map((record) => (
            <SoapGroupRecordRow
              key={record.recordId}
              record={record}
              targets={targets}
              onRename={(title) => onRenameRecord(record.recordId, title)}
              onMove={(target) => onMoveRecord(record.recordId, target)}
              onDelete={() => onDeleteRecord(record.recordId)}
              renderDetail={renderRecordDetail}
            />
          ))}
        </ul>
      )}
    </article>
  );
}
