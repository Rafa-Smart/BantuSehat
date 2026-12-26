'use client';

import type { FormEvent } from 'react';

export type SoapTab = 'latest' | 'groups';

export interface SoapTabBarProps {
  tab: SoapTab;
  groupCount: number;
  createOpen: boolean;
  onSelect: (tab: SoapTab) => void;
  onToggleCreate: () => void;
}

/** Tab Terbaru / Grup dan tombol buka-tutup form catatan baru. */
export function SoapTabBar({ tab, groupCount, createOpen, onSelect, onToggleCreate }: SoapTabBarProps) {
  return (
      <div role="tablist" aria-label="Isi halaman catatan" className="flex flex-wrap items-center gap-2">
        {(['latest', 'groups'] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => onSelect(id)}
            className={`min-h-11 rounded-xl px-5 text-sm font-bold transition ${tab === id ? 'bg-navy-900 text-white' : 'border border-sky-200 bg-white text-navy-800 hover:bg-sky-50'}`}
          >
            {id === 'latest' ? 'Terbaru' : `Grup (${groupCount})`}
          </button>
        ))}
        <button
          type="button"
          aria-expanded={createOpen}
          onClick={onToggleCreate}
          className="ml-auto min-h-11 rounded-xl border border-teal-300 bg-teal-50 px-4 text-xs font-bold text-teal-800 hover:bg-teal-100"
        >
          {createOpen ? 'Tutup form' : '＋ Catatan baru'}
        </button>
      </div>
  );
}

export interface SoapCreatePanelProps {
  busy: boolean;
  manualNote: string;
  onNoteChange: (value: string) => void;
  onFromData: () => void;
  onManualSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

/** Dua cara membuat catatan: dari data yang sudah ada, atau tulis sendiri. */
export function SoapCreatePanel({ busy, manualNote, onNoteChange, onFromData, onManualSubmit }: SoapCreatePanelProps) {
  return (
      <section aria-labelledby="soap-create-heading" className="soap-create-card rounded-2xl border border-sky-200 bg-white p-4 shadow-xs space-y-4">
        <div>
          <h2 id="soap-create-heading" className="text-sm font-extrabold text-navy-900">Buat catatan SOAP baru</h2>
          <p className="mt-1 text-xs text-slate-600">Pilih cara membuatnya. Sebelum disimpan, Anda memilih apakah catatan masuk ke grup atau berdiri sendiri.</p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={onFromData}
          className="soap-primary-action flex min-h-11 w-full flex-col items-start rounded-xl bg-teal-700 px-4 py-3 text-left text-white shadow-xs hover:bg-teal-800 disabled:opacity-50"
        >
          <span className="text-sm font-bold">Buat dari data saya</span>
          <span className="text-[11px] opacity-90">Mengambil data dari chat, skrining, pindai, dan lab yang sudah ada.</span>
        </button>

        <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400" aria-hidden="true">
          <span className="h-px flex-1 bg-sky-100" />atau tulis sendiri<span className="h-px flex-1 bg-sky-100" />
        </div>

        <form onSubmit={onManualSubmit} className="soap-manual-form space-y-2">
          <label htmlFor="soap-manual-note" className="block text-xs font-bold text-navy-900">Tulis keluhan atau kondisi Anda hari ini</label>
          <textarea
            id="soap-manual-note"
            rows={3}
            maxLength={2000}
            value={manualNote}
            onChange={(e) => onNoteChange(e.target.value)}
            placeholder="Contoh: Hari ini pusing berkurang, suhu pagi 36.9 C, obat diminum setelah makan…"
            className="w-full rounded-xl border border-sky-200 bg-sky-50/40 p-3 text-sm text-navy-900 outline-none focus:border-sky-500"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy || !manualNote.trim()}
              className="min-h-11 rounded-xl bg-navy-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-50"
            >
              Lanjut pilih grup
            </button>
          </div>
        </form>
      </section>
  );
}
