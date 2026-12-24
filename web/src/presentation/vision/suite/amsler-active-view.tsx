'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { AmslerGrid } from './amsler-grid';
import type { AmslerSession } from './use-amsler-session';

export function AmslerActiveView({ session, saving }: { session: AmslerSession; saving: boolean }) {
  const {
    amslerEye,
    setAmslerEye,
    amslerUsesLens,
    setAmslerUsesLens,
    amslerInverted,
    setAmslerInverted,
    amslerShowGhost,
    setAmslerShowGhost,
    amslerBrush,
    setAmslerBrush,
    activeAmsler,
    activeGhost,
    rightAmslerSum,
    leftAmslerSum,
    toggleAmslerCell,
    saveAmsler,
    clearActiveEyeMarks,
  } = session;

  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-lg font-bold text-navy-800">Garis Kisi Pusat Penglihatan (Amsler) · 20×20</h2>
      <p className="text-xs text-text-muted">
        Fokus pada titik merah tepat di pusat grid pada jarak ~30 cm. Tandai area yang tampak bergelombang, hilang, atau buram.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {([0, 1] as const).map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => setAmslerEye(e)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
              amslerEye === e ? 'bg-navy-800 text-white' : 'border border-sky-200 bg-white text-navy-800'
            }`}
          >
            {e === 0 ? 'Mata Kanan' : 'Mata Kiri'}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setAmslerInverted((v) => !v)}
          className="rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-xs font-bold text-navy-800"
        >
          {amslerInverted ? 'Mode Putih' : 'Mode Latar Gelap'}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['wavy', 'Bergelombang'],
            ['scotoma', 'Ada Bagian Hilang'],
            ['blur', 'Buram/Mengecil'],
          ] as const
        ).map(([b, lbl]) => (
          <button
            key={b}
            type="button"
            onClick={() => setAmslerBrush(b)}
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              amslerBrush === b ? 'bg-sky-700 text-white' : 'border border-sky-200 bg-white text-navy-800'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-navy-800">
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={amslerUsesLens}
            onChange={(e) => setAmslerUsesLens(e.target.checked)}
          />
          Memakai kacamata koreksi
        </label>
        {activeGhost.length > 0 ? (
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={amslerShowGhost}
              onChange={(e) => setAmslerShowGhost(e.target.checked)}
            />
            Ghost Overlay riwayat ({activeGhost.length} sel)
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
      <p className="text-xs font-semibold text-navy-800">
        Kanan: {rightAmslerSum.isNormal ? 'Tidak ada bagian ditandai' : `${rightAmslerSum.markedCount} sel ditandai`} · Kiri:{' '}
        {leftAmslerSum.isNormal ? 'Tidak ada bagian ditandai' : `${leftAmslerSum.markedCount} sel ditandai`}
      </p>
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={clearActiveEyeMarks}
          className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-navy-800 hover:bg-slate-50"
        >
          Bersihkan
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={saveAmsler}
          className="col-span-2 rounded-xl bg-navy-800 px-4 py-3 text-sm font-bold text-white hover:bg-navy-700 disabled:opacity-50"
        >
          Simpan &amp; Lihat Hasil
        </button>
      </div>
    </FrostedGlassCard>
  );
}
