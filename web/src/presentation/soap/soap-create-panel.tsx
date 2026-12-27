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
      <div className="soap-tabs">
        <div role="tablist" aria-label="Isi halaman catatan" className="soap-tabs__rail">
          {(['latest', 'groups'] as const).map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => onSelect(id)} className="soap-tabs__tab">
              {id === 'latest' ? 'Terbaru' : `Grup (${groupCount})`}
            </button>
          ))}
        </div>
        <button type="button" aria-expanded={createOpen} onClick={onToggleCreate} className="soap-tabs__create">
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
      <section aria-labelledby="soap-create-heading" className="soap-create-card">
        <div>
          <h2 id="soap-create-heading" className="soap-create-card__title">Buat catatan SOAP baru</h2>
          <p className="soap-create-card__hint">Pilih cara membuatnya. Sebelum disimpan, Anda memilih apakah catatan masuk ke grup atau berdiri sendiri.</p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={onFromData}
          className="soap-create-card__primary"
        >
          <span className="soap-create-card__primary-title">Buat dari data saya</span>
          <span className="soap-create-card__primary-note">Mengambil data dari chat, skrining, pindai, dan lab yang sudah ada.</span>
        </button>

        <div className="soap-create-card__or" aria-hidden="true">
          <span />atau tulis sendiri<span />
        </div>

        <form onSubmit={onManualSubmit} className="soap-manual-form">
          <label htmlFor="soap-manual-note" className="soap-manual-form__label">Tulis keluhan atau kondisi Anda hari ini</label>
          <textarea
            id="soap-manual-note"
            rows={3}
            maxLength={2000}
            value={manualNote}
            onChange={(e) => onNoteChange(e.target.value)}
            placeholder="Contoh: Hari ini pusing berkurang, suhu pagi 36.9 C, obat diminum setelah makan…"
            className="soap-manual-form__input"
          />
          <div className="soap-manual-form__actions">
            <button
              type="submit"
              disabled={busy || !manualNote.trim()}
              className="soap-btn soap-btn--primary"
            >
              Lanjut pilih grup
            </button>
          </div>
        </form>
      </section>
  );
}
