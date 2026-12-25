'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import type { MotorTab } from './motor-constants';

export function MotorHeaderCard({
  tab,
  onSelectSpiral,
  onSelectTapping,
}: {
  tab: MotorTab;
  onSelectSpiral: () => void;
  onSelectTapping: () => void;
}) {
  return (
    <FrostedGlassCard padding="p-6" className="space-y-3">
      <h2 className="text-xl font-bold text-navy-800">
        Tes Gerak Tangan & Koordinasi (Perkiraan Awal)
      </h2>
      <p className="text-sm leading-relaxed text-text-muted">
        Mengukur kestabilan gerak tangan lewat gambar spiral (menganalisis getaran 3–12 Hz)
        dan kecepatan ritme jari lewat ketuk jari 10 detik. Ini perkiraan awal, bukan
        diagnosis. Untuk tes keseimbangan dengan sensor gerak ponsel, buka aplikasi Android melalui petunjuk di atas.
      </p>
      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={onSelectSpiral}
          className={`rounded-xl border px-4 py-2 text-xs font-bold ${
            tab === 'spiral'
              ? 'border-navy-800 bg-navy-800 text-white'
              : 'border-sky-200 bg-white text-navy-800'
          }`}
        >
          Gambar Spiral
        </button>
        <button
          type="button"
          onClick={onSelectTapping}
          className={`rounded-xl border px-4 py-2 text-xs font-bold ${
            tab === 'tapping'
              ? 'border-navy-800 bg-navy-800 text-white'
              : 'border-sky-200 bg-white text-navy-800'
          }`}
        >
          Ketuk Jari (10 Detik)
        </button>
      </div>
    </FrostedGlassCard>
  );
}
