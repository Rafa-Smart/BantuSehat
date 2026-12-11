'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';

export function DinPrepareView({ startDinTest }: { startDinTest: () => void }) {
  return (
      <div className="space-y-4">
        <FrostedGlassCard padding="p-6" className="space-y-3">
          <h2 className="text-lg font-bold text-navy-800">
            Tes Digits-in-Noise (DIN) Bahasa Indonesia
          </h2>
          <p className="text-sm leading-relaxed text-text-muted">
            Tugas buatan BantuSehat: dengarkan 12 triplet angka Bahasa Indonesia di atas derau latar adaptif.
            Ini berbeda dari hearWHO dan belum memiliki validasi atau norma Bahasa Indonesia.
          </p>
          <p className="text-xs text-text-muted">
            Tidak terkalibrasi (calibrated: false). Lebih tahan perbedaan earphone karena berbasis rasio SNR relatif.
          </p>
        </FrostedGlassCard>
        <button
          type="button"
          onClick={startDinTest}
          className="w-full rounded-2xl bg-teal-700 px-5 py-3.5 text-sm font-bold text-white hover:bg-teal-800"
        >
          Mulai Tes Digits-in-Noise (12 Triplet)
        </button>
      </div>
  );
}
