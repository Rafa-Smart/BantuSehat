'use client';

import { TINNITUS_PITCH_PRESETS_HZ } from '@/domain/services/hearing-screening';
import type { PlayToneFn, TinnitusEar } from './hearing-types';

interface Props {
  tinnitusPitchHz: number;
  setTinnitusPitchHz: (hz: number) => void;
  tinnitusEar: TinnitusEar;
  setTinnitusEar: (ear: TinnitusEar) => void;
  playTone: PlayToneFn;
}

export function TinnitusPitchSection({ tinnitusPitchHz, setTinnitusPitchHz, tinnitusEar, setTinnitusEar, playTone }: Props) {
  const logMin = Math.log2(250);
  const logMax = Math.log2(12000);
  const logVal = Math.max(logMin, Math.min(logMax, Math.log2(Math.max(250, tinnitusPitchHz))));
  return (
      <div className="space-y-2">
        <p className="text-xs font-bold text-navy-800">
          1. Fine Pitch Matching Logaritmik: {tinnitusPitchHz} Hz
        </p>
        <input
          type="range"
          min={logMin}
          max={logMax}
          step={0.02}
          value={logVal}
          onChange={(e) => {
            const hz = Math.round(Math.pow(2, Number(e.target.value)) / 25) * 25;
            setTinnitusPitchHz(Math.max(250, Math.min(12000, hz)));
          }}
          className="w-full"
        />
        <div className="flex flex-wrap gap-1.5">
          {TINNITUS_PITCH_PRESETS_HZ.map((hz) => (
            <button
              key={hz}
              type="button"
              onClick={() => setTinnitusPitchHz(hz)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                tinnitusPitchHz === hz
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-white text-navy-800'
              }`}
            >
              {hz} Hz
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {(['right', 'left', 'both'] as const).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => setTinnitusEar(side)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                tinnitusEar === side
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-white text-navy-800'
              }`}
            >
              {side === 'right' ? 'Kanan' : side === 'left' ? 'Kiri' : 'Keduanya'}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() =>
              playTone(Math.max(250, Math.round(tinnitusPitchHz / 2)), tinnitusEar, 0.14, 0.85)
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800"
          >
            Cek 0.5× ({Math.max(250, Math.round(tinnitusPitchHz / 2))} Hz)
          </button>
          <button
            type="button"
            onClick={() => playTone(tinnitusPitchHz, tinnitusEar, 0.14, 0.85)}
            className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white"
          >
            Putar 1× ({tinnitusPitchHz} Hz)
          </button>
          <button
            type="button"
            onClick={() =>
              playTone(Math.min(12000, tinnitusPitchHz * 2), tinnitusEar, 0.14, 0.85)
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800"
          >
            Cek 2× ({Math.min(12000, tinnitusPitchHz * 2)} Hz)
          </button>
        </div>
      </div>
  );
}
