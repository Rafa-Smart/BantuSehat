'use client';

/** Kalibrasi ukuran layar dengan kartu ATM/KTP (sekali saja) agar ukuran huruf sesuai skala Jaeger. */
export function JaegerCalibration({ calibrationWidthPx, setCalibrationWidthPx }: { calibrationWidthPx: number; setCalibrationWidthPx: (value: number) => void }) {
  return (
    <div className="space-y-2 rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
      <h3 className="text-sm font-bold text-navy-900">Atur ukuran layar (sekali saja)</h3>
      <p className="text-sm text-text-muted">Tempelkan kartu ATM atau KTP (lebar 85,6 mm) ke layar, lalu geser sampai lebar kotak sama dengan kartu. Ini membuat ukuran huruf tes sesuai standar.</p>
      <div
        className="mx-auto flex items-center justify-center rounded-xl border-2 border-sky-600 bg-white text-xs font-bold text-navy-800"
        style={{ width: `${calibrationWidthPx}px`, height: `${Math.round(calibrationWidthPx * (53.98 / 85.6))}px`, maxWidth: '100%' }}
      >
        Kartu 85,6 × 54,0 mm
      </div>
      <input type="range" min={180} max={480} value={calibrationWidthPx} onChange={(e) => setCalibrationWidthPx(Number(e.target.value))} className="w-full" />
    </div>
  );
}
