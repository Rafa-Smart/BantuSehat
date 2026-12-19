'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import type { SoapGroup, SoapGroupTarget } from '@/domain/entities/soap-group';
import { toSoapGroupTarget, validateSoapGroupName } from '@/domain/soap/soap-group-rules';
import { BusySkeleton } from '@/presentation/components/loading-skeleton';

const NO_GROUP = '';
const NEW_GROUP = '__new__';

export interface SoapGroupChoiceDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  groups: SoapGroup[];
  busy?: boolean;
  onConfirm: (target: SoapGroupTarget) => void;
  onClose: () => void;
}

/** Pilihan sebelum catatan disimpan: tanpa grup, grup yang ada, atau grup baru. */
export function SoapGroupChoiceDialog({
  title, description, confirmLabel, groups, busy = false, onConfirm, onClose,
}: SoapGroupChoiceDialogProps) {
  const [choice, setChoice] = useState<string>(NO_GROUP);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const headingId = useId();
  const radioName = useId();
  const newNameId = useId();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (choice === NEW_GROUP) {
      const validation = validateSoapGroupName(newName);
      if (validation) {
        setError(validation);
        return;
      }
    }
    setError(null);
    onConfirm(toSoapGroupTarget(choice, newName));
  }

  const options: { value: string; label: string; hint: string }[] = [
    { value: NO_GROUP, label: 'Tanpa grup', hint: 'Simpan sebagai catatan tunggal. Bisa dimasukkan ke grup nanti.' },
    ...groups.map((group) => ({
      value: group.id,
      label: group.name,
      hint: `${group.records.length} catatan di grup ini`,
    })),
    { value: NEW_GROUP, label: '+ Grup baru', hint: 'Buat grup baru dengan nama yang Anda tulis.' },
  ];

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-navy-900/40 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full space-y-4 overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:max-w-md sm:rounded-3xl"
      >
        <div>
          <h2 id={headingId} className="text-base font-extrabold text-navy-900">{title}</h2>
          <p className="mt-1 text-xs text-slate-600">{description}</p>
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-2 text-xs font-bold text-navy-900">Masukkan ke grup</legend>
          {options.map((option) => (
            <label
              key={option.value || 'none'}
              className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                choice === option.value ? 'border-sky-600 bg-sky-50' : 'border-sky-200 bg-white hover:bg-sky-50/60'
              }`}
            >
              <input
                type="radio"
                name={radioName}
                value={option.value}
                checked={choice === option.value}
                onChange={() => setChoice(option.value)}
                disabled={busy}
                className="mt-0.5 size-4 accent-sky-700"
              />
              <span className="min-w-0">
                <span className="block text-sm font-bold text-navy-900">{option.label}</span>
                <span className="block text-[11px] text-slate-600">{option.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {choice === NEW_GROUP && (
          <div className="space-y-1">
            <label htmlFor={newNameId} className="block text-xs font-bold text-navy-900">Nama grup baru</label>
            <input
              id={newNameId}
              type="text"
              value={newName}
              maxLength={80}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Contoh: Luka jatuh"
              disabled={busy}
              className="min-h-11 w-full rounded-xl border border-sky-200 bg-sky-50/40 px-3 text-sm text-navy-900 outline-none focus:border-sky-500"
            />
          </div>
        )}

        {error && <p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}

        <div className="sticky -bottom-5 -mx-5 -mb-5 flex flex-col-reverse gap-2 border-t border-sky-100 bg-white px-5 py-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-11 rounded-xl border border-sky-200 px-4 py-2 text-xs font-bold text-navy-800 hover:bg-sky-50 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-11 rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {busy ? <><BusySkeleton /> Menyimpan…</> : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
