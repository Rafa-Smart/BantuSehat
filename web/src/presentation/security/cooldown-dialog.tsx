'use client';

import { formatWait } from '@/domain/security/escalating-cooldown';

/** Popup galat saat terlalu sering mencoba; hitungan mundur hidup dan tertutup otomatis saat kunci habis. */
export function CooldownDialog({ waitMs, onClose, action = 'Terlalu banyak percobaan' }: { waitMs: number; onClose: () => void; action?: string }) {
  if (waitMs <= 0) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-navy-950/60 p-4" role="presentation">
      <div role="alertdialog" aria-modal="true" aria-labelledby="cooldown-title" aria-describedby="cooldown-desc" className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
        <span aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-2xl text-rose-700">⏳</span>
        <h2 id="cooldown-title" className="mt-4 text-lg font-bold text-navy-900">{action}</h2>
        <p id="cooldown-desc" className="mt-2 text-sm leading-relaxed text-text-body">
          Demi keamanan akun, coba lagi dalam
        </p>
        <p role="timer" aria-live="polite" className="mt-1 font-mono text-3xl font-extrabold text-rose-700">{formatWait(waitMs)}</p>
        <p className="mt-3 text-xs text-text-muted">Menekan tombol terus-menerus akan memperpanjang waktu tunggu.</p>
        <button type="button" onClick={onClose} className="mt-5 min-h-11 w-full cursor-pointer rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-bold text-white">Mengerti</button>
      </div>
    </div>
  );
}
