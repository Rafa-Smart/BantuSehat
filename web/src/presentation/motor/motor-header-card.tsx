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
      <h1 className="text-xl font-bold text-navy-800">
        Skrining Motorik &amp; Koordinasi (Indikatif)
      </h1>
      <p className="text-sm leading-relaxed text-text-muted">
        Mengukur kestabilan gerak halus via Spiral Archimedes v2 (analisis spektral FFT 3–12 Hz)
        dan kecepatan ritme jari via Dual-Pad Finger Tapping 10 detik. Bersifat indikatif
        non-diagnostik. Untuk tes keseimbangan Romberg 2D berbasis sensor IMU, buka aplikasi Android melalui petunjuk di atas.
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
          Spiral Archimedes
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
          Finger Tapping (10s)
        </button>
      </div>
    </FrostedGlassCard>
  );
}
