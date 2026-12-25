'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';

export function DinPrepareView({ startDinTest }: { startDinTest: () => void }) {
  return (
    <div className="space-y-4">
      <FrostedGlassCard padding="p-6" className="space-y-3">
        <h2 className="text-lg font-bold text-navy-800">
          Tes Angka dalam Bising (Digits-in-Noise)
        </h2>
        <p className="text-sm leading-relaxed text-text-muted">
          Tes buatan BantuSehat: dengarkan 12 set berisi 3 angka Bahasa Indonesia di tengah suara bising yang berubah-ubah.
          Tes ini berbeda dari hearWHO dan belum diuji atau punya nilai acuan untuk Bahasa Indonesia.
        </p>
        <p className="text-xs text-text-muted">
          Volume tidak diukur dengan alat. Hasilnya lebih tahan terhadap beda earphone karena membandingkan suara angka dengan suara bising.
        </p>
      </FrostedGlassCard>
      <button
        type="button"
        onClick={startDinTest}
        className="w-full rounded-2xl bg-teal-700 px-5 py-3.5 text-sm font-bold text-white hover:bg-teal-800"
      >
        Mulai Tes Angka dalam Bising (12 Set)
      </button>
    </div>
  );
}
