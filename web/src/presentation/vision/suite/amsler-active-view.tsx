'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { AmslerGrid } from './amsler-grid';
import type { AmslerSession } from './use-amsler-session';

const BRUSHES = [
  ['wavy', 'Bergelombang', 'garis tampak melengkung'],
  ['scotoma', 'Ada bagian hilang', 'ada kotak kosong atau gelap'],
  ['blur', 'Buram/mengecil', 'garis kabur atau tampak menyempit'],
] as const;

/** Satu mata pada tes Amsler: tatap titik tengah, tandai area yang tampak salah, lalu selesai. */
export function AmslerActiveView({ session, saving }: { session: AmslerSession; saving: boolean }) {
  const {
    amslerEye, amslerUsesLens, setAmslerUsesLens, amslerInverted, setAmslerInverted, amslerShowGhost, setAmslerShowGhost,
    amslerBrush, setAmslerBrush, activeAmsler, activeGhost, toggleAmslerCell, finishAmslerEye, clearActiveEyeMarks,
  } = session;
  const marked = Object.keys(activeAmsler).length;
  const right = amslerEye === 0;

  return (
    <FrostedGlassCard padding="p-6 sm:p-8" className="space-y-5">
      <header className="space-y-1">
        <p className="text-xs font-bold text-sky-700">Mata {right ? 'kanan' : 'kiri'} · tutup mata {right ? 'kiri' : 'kanan'}</p>
        <h2 className="text-xl font-extrabold text-navy-900">Adakah garis yang bengkok, putus, atau kabur?</h2>
        <p className="text-sm leading-relaxed text-text-muted">
          Tatap titik di tengah kisi dari jarak sekitar 30 cm dan jangan melirik. Bila ada area yang tampak salah, pilih jenisnya di bawah lalu ketuk kotak di area itu. Bila semuanya lurus, langsung tekan selesai.
        </p>
      </header>
      <div className="grid gap-2 sm:grid-cols-3">
        {BRUSHES.map(([b, label, hint]) => (
          <button
            key={b}
            type="button"
            onClick={() => setAmslerBrush(b)}
            className={`rounded-2xl border-2 px-3 py-3 text-left transition ${amslerBrush === b ? 'border-sky-700 bg-sky-700 text-white' : 'border-sky-200 bg-white text-navy-800'}`}
          >
            <span className="block text-sm font-bold">{label}</span>
            <span className={`block text-xs ${amslerBrush === b ? 'text-sky-100' : 'text-text-muted'}`}>{hint}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs text-navy-800">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={amslerUsesLens} onChange={(e) => setAmslerUsesLens(e.target.checked)} />
          Memakai kacamata koreksi
        </label>
        <button type="button" onClick={() => setAmslerInverted((v) => !v)} className="rounded-xl border border-sky-200 bg-white px-3 py-1.5 font-bold">
          {amslerInverted ? 'Latar putih' : 'Latar gelap'}
        </button>
        {activeGhost.length > 0 ? (
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={amslerShowGhost} onChange={(e) => setAmslerShowGhost(e.target.checked)} />
            Tampilkan tanda tes sebelumnya ({activeGhost.length} kotak)
          </label>
        ) : null}
      </div>
      <AmslerGrid
        activeAmsler={activeAmsler}
        activeGhost={activeGhost}
        amslerShowGhost={amslerShowGhost}
        amslerInverted={amslerInverted}
        toggleAmslerCell={toggleAmslerCell}
      />
      <p className="text-sm font-semibold text-navy-800">{marked === 0 ? 'Belum ada kotak ditandai (semua garis tampak lurus).' : `${marked} kotak ditandai.`}</p>
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={clearActiveEyeMarks} className="rounded-2xl border-2 border-slate-300 bg-white px-4 py-3.5 text-sm font-bold text-navy-800 hover:bg-slate-50">
          Bersihkan
        </button>
        <button type="button" disabled={saving} onClick={finishAmslerEye} className="col-span-2 rounded-2xl bg-navy-800 px-4 py-3.5 text-sm font-bold text-white hover:bg-navy-700 disabled:opacity-50">
          {right ? 'Selesai, lanjut ke mata kiri' : 'Selesai dan lihat hasil'}
        </button>
      </div>
    </FrostedGlassCard>
  );
}
