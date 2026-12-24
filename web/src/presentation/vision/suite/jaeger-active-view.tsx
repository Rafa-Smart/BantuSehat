'use client';

import {
  JAEGER_LEVELS,
  JAEGER_PASSAGES,
  buildJaegerChoices,
  jaegerFontSizePx,
} from '@/domain/services/vision-suite';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import type { JaegerSession } from './use-jaeger-session';

interface Props {
  session: JaegerSession;
  savedPpm: number | null;
  pixelsPerMm: number;
  calibrationWidthPx: number;
  setCalibrationWidthPx: (value: number) => void;
}

export function JaegerActiveView({ session, savedPpm, pixelsPerMm, calibrationWidthPx, setCalibrationWidthPx }: Props) {
  const { jaegerEye, jaegerStepIdx, handleJaegerOption } = session;
  const currentJaegerLevel = JAEGER_LEVELS[jaegerStepIdx] ?? 14;
  const currentPassage = JAEGER_PASSAGES[currentJaegerLevel] ?? JAEGER_PASSAGES[14]!;

  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-lg font-bold text-navy-800">Tes Baca Dekat (Jaeger) · Cek Pemahaman Kalimat</h2>
      <p className="text-xs font-semibold text-sky-700">
        Mata {jaegerEye === 0 ? 'Kanan' : 'Kiri'} · Tingkat J{currentJaegerLevel} ({currentPassage.mEquivalent}) @ ~35 cm
      </p>
      {savedPpm === null ? (
        <div className="space-y-2">
          <p className="text-xs text-text-muted">
            Tempelkan kartu ATM/KTP (85,6 mm) ke layar, lalu geser slider sampai lebar kotak sama dengan kartu:
          </p>
          <div
            className="mx-auto flex items-center justify-center rounded-xl border-2 border-sky-600 bg-sky-50 text-xs font-bold text-navy-800"
            style={{
              width: `${calibrationWidthPx}px`,
              height: `${Math.round(calibrationWidthPx * (53.98 / 85.6))}px`,
              maxWidth: '100%',
            }}
          >
            Kartu 85,6 × 54,0 mm
          </div>
          <input
            type="range"
            min={180}
            max={480}
            value={calibrationWidthPx}
            onChange={(e) => setCalibrationWidthPx(Number(e.target.value))}
            className="w-full"
          />
        </div>
      ) : null}
      <div className="rounded-xl border border-sky-200 bg-white p-4">
        <p
          style={{ fontSize: `${jaegerFontSizePx(currentJaegerLevel, pixelsPerMm)}px` }}
          className="leading-relaxed text-navy-950"
        >
          {currentPassage.sentence}
        </p>
      </div>
      <p className="text-xs font-bold text-navy-800">
        Cek: kata mana yang ada di kalimat di atas?
      </p>
      <div className="grid grid-cols-2 gap-2">
        {buildJaegerChoices(currentPassage, jaegerEye * 97 + currentJaegerLevel * 31).map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => handleJaegerOption(opt)}
            className="rounded-xl border border-sky-200 bg-white px-3 py-2.5 text-xs font-bold text-navy-800 hover:bg-sky-50"
          >
            {opt}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => handleJaegerOption(null)}
        className="w-full text-xs font-semibold text-text-muted hover:text-navy-800"
      >
        Teks terlalu kecil / tidak terbaca
      </button>
    </FrostedGlassCard>
  );
}
