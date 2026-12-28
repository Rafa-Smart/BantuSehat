'use client';

import { useState } from 'react';
import { formatCommunityClock } from '@/domain/community/community-format';

interface SoapSaveButtonProps {
  saved: boolean;
  /** Waktu simpan pada sesi ini (ISO); menampilkan jamnya setelah berhasil. */
  savedAt?: string;
  onSave: () => Promise<void>;
}

/** Tombol "Simpan ke riwayat" dengan status jelas: menyimpan, tersimpan (dengan jam), atau gagal beserta alasannya. */
export function SoapSaveButton({ saved, savedAt, onSave }: SoapSaveButtonProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const done = saved || Boolean(savedAt);

  async function run() {
    setBusy(true); setError('');
    try { await onSave(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'SOAP gagal disimpan.'); }
    finally { setBusy(false); }
  }

  if (done) {
    return (
      <p role="status" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-emerald-50 px-3 text-xs font-bold text-emerald-800">
        <span aria-hidden="true">✓</span>
        {savedAt ? `Tersimpan di riwayat Anda, ${formatCommunityClock(savedAt)}` : 'Sudah ada di riwayat Anda'}
      </p>
    );
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <button type="button" disabled={busy} onClick={() => void run()} className="min-h-9 cursor-pointer rounded-lg bg-teal-700 px-3 text-xs font-bold text-white disabled:opacity-60">
        {busy ? 'Menyimpan…' : 'Simpan ke riwayat saya'}
      </button>
      {error && <p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}
    </div>
  );
}
