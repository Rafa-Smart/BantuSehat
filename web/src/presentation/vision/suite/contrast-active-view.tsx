'use client';

import { CONTRAST_LOG_CS_LEVELS, contrastGrayChannel } from '@/domain/services/vision-suite';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import type { ContrastSession } from './use-contrast-session';

export function ContrastActiveView({ session }: { session: ContrastSession }) {
  const { csEye, csTripletIdx, csLetterPos, csLetter, csChoices, handleContrastChoice } = session;
  const currentLogCs = CONTRAST_LOG_CS_LEVELS[csTripletIdx] ?? 0;
  const currentGray = contrastGrayChannel(currentLogCs);

  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-lg font-bold text-navy-800">
        Tes Kontras Huruf (Tes Awal)
      </h2>
      <p className="text-xs font-semibold text-sky-700">
        Mata {csEye === 0 ? 'Kanan' : 'Kiri'} · Tingkat kontras {currentLogCs.toFixed(2)} · Huruf {csLetterPos + 1}/3
      </p>
      <div className="flex h-60 items-center sm:h-80 justify-center rounded-2xl border border-sky-200 bg-white">
        <span
          style={{
            fontSize: 'clamp(120px, 26vw, 200px)',
            fontWeight: 800,
            color: `rgb(${currentGray}, ${currentGray}, ${currentGray})`,
          }}
        >
          {csLetter}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {csChoices.map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => handleContrastChoice(ch)}
            className="h-16 rounded-2xl border-2 border-sky-200 bg-white text-2xl font-extrabold sm:h-20 text-navy-800 hover:bg-sky-50"
          >
            {ch}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => handleContrastChoice(null)}
        className="w-full rounded-xl border border-slate-300 px-4 py-4 text-base font-bold text-slate-700 hover:bg-slate-50"
      >
        Tidak Terlihat (Akhiri Mata Ini)
      </button>
    </FrostedGlassCard>
  );
}
