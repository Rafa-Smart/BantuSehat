'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { HEARING_FREQUENCIES_HZ } from '@/domain/services/hearing-screening';
import type { HwView } from './hearing-types';

interface Props {
  hwView: HwView;
  playingTone: boolean;
  playCurrentHwPrompt: () => void;
  recordHwResponse: (heard: boolean) => Promise<void>;
}

export function PureToneActiveView({ hwView, playingTone, playCurrentHwPrompt, recordHwResponse }: Props) {
  return (
      <FrostedGlassCard padding="p-6" className="space-y-4 text-center">
        <div className="flex items-center justify-between text-xs font-bold text-navy-800">
          <span>
            {hwView.ear === 'right'
              ? 'Langkah 1/2 · Telinga Kanan'
              : 'Langkah 2/2 · Telinga Kiri'}
          </span>
          <span>
            Frekuensi {hwView.freqIndex + 1}/{HEARING_FREQUENCIES_HZ.length}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
          <div
            className="h-full rounded-full bg-sky-600 transition-all"
            style={{ width: `${Math.round(hwView.progressFraction * 100)}%` }}
          />
        </div>

        <div className="rounded-2xl border border-sky-200/80 bg-slate-50/80 py-6 px-4 space-y-3">
          <p className="text-3xl font-extrabold text-navy-800">{hwView.frequencyHz} Hz</p>
          <p className="text-xs text-text-muted">
            Level relatif adaptif: {hwView.relativeDb} dB rel (Langkah {hwView.levelIndex + 1}/7)
          </p>
          <button
            type="button"
            disabled={playingTone}
            onClick={playCurrentHwPrompt}
            className="rounded-xl bg-sky-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {playingTone ? 'Memutar Stimulus...' : `Putar Nada ${hwView.frequencyHz} Hz`}
          </button>
        </div>

        <p className="text-xs text-text-muted">
          Jawab sesuai yang benar-benar terdengar. Sebagian percobaan sengaja hening (catch trial).
        </p>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void recordHwResponse(false)}
            className="rounded-xl border border-slate-300 py-3 text-sm font-bold text-navy-800 hover:bg-slate-50"
          >
            Tidak Terdengar
          </button>
          <button
            type="button"
            onClick={() => void recordHwResponse(true)}
            className="rounded-xl bg-navy-800 py-3 text-sm font-bold text-white hover:bg-navy-700"
          >
            Terdengar
          </button>
        </div>
      </FrostedGlassCard>
  );
}
