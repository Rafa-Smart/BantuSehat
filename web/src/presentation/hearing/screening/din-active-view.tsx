'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { DigitsInNoiseSession } from '@/domain/services/digits-in-noise';
import type { DinView } from './hearing-types';

interface Props {
  dinView: DinView;
  dinPlaying: boolean;
  dinInput: string;
  setDinInput: (update: (prev: string) => string) => void;
  playDinStimulus: () => void;
  submitDinAnswer: () => Promise<void>;
}

export function DinActiveView({ dinView, dinPlaying, dinInput, setDinInput, playDinStimulus, submitDinAnswer }: Props) {
  return (
      <FrostedGlassCard padding="p-6" className="space-y-4">
        <div className="flex items-center justify-between text-xs font-bold text-navy-800">
          <span>
            Triplet {dinView.trialIndex + 1} / {DigitsInNoiseSession.totalTrials}
          </span>
          <span className="rounded-full bg-sky-100 px-3 py-1 text-navy-800">
            SNR {dinView.snrDb >= 0 ? '+' : ''}
            {dinView.snrDb} dB rel
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-sky-100">
          <div
            className="h-full rounded-full bg-teal-600 transition-all"
            style={{
              width: `${Math.round((dinView.trialIndex / DigitsInNoiseSession.totalTrials) * 100)}%`,
            }}
          />
        </div>

        <button
          type="button"
          disabled={dinPlaying}
          onClick={playDinStimulus}
          className="w-full rounded-xl bg-teal-700 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {dinPlaying ? 'Memutar Derau + 3 Angka...' : 'Putar Derau + 3 Angka'}
        </button>

        <div className="flex justify-center gap-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-sky-200 bg-slate-50 text-2xl font-extrabold text-navy-800"
            >
              {dinInput[idx] ?? '•'}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              disabled={dinInput.length >= 3}
              onClick={() => setDinInput((prev) => (prev.length < 3 ? prev + d : prev))}
              className="rounded-xl border border-slate-200 bg-white py-2.5 text-base font-bold text-navy-800 hover:bg-sky-50 disabled:opacity-40"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            disabled={dinInput.length === 0}
            onClick={() => setDinInput((prev) => prev.slice(0, -1))}
            className="rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-navy-800 hover:bg-slate-50 disabled:opacity-40"
          >
            Hapus
          </button>
          <button
            type="button"
            disabled={dinInput.length >= 3}
            onClick={() => setDinInput((prev) => (prev.length < 3 ? `${prev}0` : prev))}
            className="rounded-xl border border-slate-200 bg-white py-2.5 text-base font-bold text-navy-800 hover:bg-sky-50 disabled:opacity-40"
          >
            0
          </button>
          <button
            type="button"
            disabled={dinInput.length < 3}
            onClick={() => void submitDinAnswer()}
            className="rounded-xl bg-navy-800 py-2.5 text-xs font-bold text-white hover:bg-navy-700 disabled:opacity-40"
          >
            Kirim
          </button>
        </div>
      </FrostedGlassCard>
  );
}
