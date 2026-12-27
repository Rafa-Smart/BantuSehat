'use client';

import { useState, type ReactNode } from 'react';
import type { SoapGroup, SoapGroupRecord, SoapGroupTarget } from '@/domain/entities/soap-group';
import { toSoapGroupTarget } from '@/domain/soap/soap-group-rules';

const NEW_GROUP_CHOICE = '__new__';

export interface SoapGroupRecordRowProps {
  record: SoapGroupRecord;
  /** Grup yang bisa dituju; grup asal rekam sudah dikeluarkan oleh pemanggil. */
  targets: SoapGroup[];
  onRename: (title: string) => Promise<boolean>;
  onMove: (target: SoapGroupTarget) => Promise<boolean>;
  /** Hapus permanen rekam ini; pemanggil memuat ulang daftar. */
  onDelete: () => Promise<boolean>;
  /** Bila ada, tombol "Lihat isi" membuka dokumen SOAP lengkap di bawah baris ini. */
  renderDetail?: (recordId: string) => ReactNode;
}

const fieldClass = 'min-h-11 rounded-xl border border-sky-200 bg-white px-3 py-2 text-xs text-navy-900 outline-none focus:border-sky-500';
const buttonClass = 'min-h-11 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50';

/** Satu rekam di dalam grup: judul bisa diubah, dan rekam bisa dipindah ke grup lain. */
export function SoapGroupRecordRow({ record, targets, onRename, onMove, onDelete, renderDetail }: SoapGroupRecordRowProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(record.title);
  const [choice, setChoice] = useState('');
  const [newName, setNewName] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  async function saveTitle() {
    setIsBusy(true);
    const ok = await onRename(draftTitle);
    setIsBusy(false);
    if (ok) setIsEditing(false);
  }

  async function moveRecord() {
    setIsBusy(true);
    const ok = await onMove(toSoapGroupTarget(choice, newName));
    setIsBusy(false);
    if (ok) {
      setChoice('');
      setNewName('');
    }
  }

  async function deleteRecord() {
    if (!window.confirm(`Hapus catatan "${record.title}" secara permanen? Tindakan ini tidak bisa dibatalkan.`)) return;
    setIsBusy(true);
    await onDelete();
    setIsBusy(false);
  }

  const canMove = choice !== '' && (choice !== NEW_GROUP_CHOICE || newName.trim().length > 0);

  return (
    <li className="rounded-xl border border-sky-100 bg-sky-50/40 p-3 space-y-2">
      {isEditing ? (
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            aria-label="Judul catatan"
            value={draftTitle}
            maxLength={120}
            onChange={(event) => setDraftTitle(event.target.value)}
            className={`${fieldClass} flex-1`}
          />
          <div className="flex gap-2">
            <button type="button" disabled={isBusy} onClick={() => void saveTitle()} className={buttonClass}>Simpan</button>
            <button type="button" disabled={isBusy} onClick={() => { setDraftTitle(record.title); setIsEditing(false); }} className="min-h-11 rounded-xl border border-sky-200 bg-white px-4 py-2 text-xs font-bold text-navy-800">Batal</button>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-bold text-navy-900 truncate">{record.title}</p>
            <p className="text-[11px] text-text-muted">{record.recordNumber}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {renderDetail && (
              <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen((open) => !open)} className="min-h-11 rounded-xl bg-teal-700 px-3 text-xs font-bold text-white hover:bg-teal-800">
                {isOpen ? 'Tutup isi' : 'Lihat isi'}
              </button>
            )}
            <button type="button" onClick={() => setIsEditing(true)} className="min-h-11 px-2 text-xs font-bold text-sky-800 hover:underline">
              Ubah judul
            </button>
            <button type="button" disabled={isBusy} onClick={() => void deleteRecord()} className="min-h-11 px-2 text-xs font-bold text-rose-700 hover:underline disabled:opacity-50">
              Hapus
            </button>
          </div>
        </div>
      )}
      {renderDetail && isOpen && <div className="pt-2">{renderDetail(record.recordId)}</div>}

      {targets.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            aria-label="Pindahkan ke grup"
            value={choice}
            onChange={(event) => setChoice(event.target.value)}
            className={`${fieldClass} flex-1`}
          >
            <option value="">Pindahkan ke grup…</option>
            {targets.map((group) => (
              <option key={group.id} value={group.id}>{group.name}</option>
            ))}
            <option value={NEW_GROUP_CHOICE}>+ Grup baru</option>
          </select>
          {choice === NEW_GROUP_CHOICE && (
            <input
              aria-label="Nama grup baru"
              value={newName}
              maxLength={80}
              placeholder="Nama grup baru"
              onChange={(event) => setNewName(event.target.value)}
              className={`${fieldClass} flex-1`}
            />
          )}
          <button type="button" disabled={isBusy || !canMove} onClick={() => void moveRecord()} className={buttonClass}>
            Pindahkan
          </button>
        </div>
      )}
    </li>
  );
}
