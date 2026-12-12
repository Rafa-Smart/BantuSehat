'use client';

import { FrostedGlassCard } from '../components/frosted-glass-card';

export function ScreeningRecordNotFoundCard({
  onViewHistory,
  onBackCatalog,
}: {
  onViewHistory: () => void;
  onBackCatalog: () => void;
}) {
  return (
    <FrostedGlassCard
      radius={22}
      padding="p-6"
      className="bg-white/95 border-amber-200 space-y-3 text-center"
    >
      <p className="text-sm font-bold text-navy-800">
        Rekaman skrining tidak ditemukan
      </p>
      <p className="text-xs text-text-muted leading-relaxed">
        Hasil skrining ini mungkin telah dihapus dari riwayat atau berasal dari sesi akun berbeda.
      </p>
      <div className="pt-2 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={onViewHistory}
          className="min-h-11 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer transition-colors"
        >
          Lihat Semua Riwayat
        </button>
        <button
          type="button"
          onClick={onBackCatalog}
          className="min-h-11 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-800 text-xs font-bold cursor-pointer transition-colors"
        >
          Pilih Modul Lain
        </button>
      </div>
    </FrostedGlassCard>
  );
}
