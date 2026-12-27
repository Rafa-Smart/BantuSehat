import type { ReactNode } from 'react';

/** Rincian teknis (untuk dokter/ingin tahu lebih): tertutup secara bawaan agar hasil utama tetap mudah dibaca. */
export function ScanTechnicalDetails({ children }: { children: ReactNode }) {
  return (
    <details className="group rounded-2xl border border-slate-200 bg-white/70 p-4">
      <summary className="cursor-pointer text-sm font-bold text-navy-800">
        Rincian teknis pemeriksaan (untuk dokter)
      </summary>
      <div className="mt-4 space-y-4">{children}</div>
    </details>
  );
}
