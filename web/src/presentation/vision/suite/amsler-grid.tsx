'use client';

import { AMSLER_GRID_DIMENSION } from '@/domain/services/vision-suite';
import type { AmslerSession } from './use-amsler-session';

type Props = Pick<
  AmslerSession,
  'activeAmsler' | 'activeGhost' | 'amslerShowGhost' | 'amslerInverted' | 'toggleAmslerCell'
>;

export function AmslerGrid({ activeAmsler, activeGhost, amslerShowGhost, amslerInverted, toggleAmslerCell }: Props) {
  return (
    <div className="relative mx-auto w-full max-w-[26rem]">
      <div
        className="grid border border-slate-700"
        style={{ gridTemplateColumns: `repeat(${AMSLER_GRID_DIMENSION}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: AMSLER_GRID_DIMENSION * AMSLER_GRID_DIMENSION }, (_, idx) => {
          const r = Math.floor(idx / AMSLER_GRID_DIMENSION);
          const c = idx % AMSLER_GRID_DIMENSION;
          const key = `R${r}C${c}`;
          const mark = activeAmsler[key];
          const isGhost = amslerShowGhost && activeGhost.includes(key);
          const bg =
            mark === 'wavy'
              ? 'bg-amber-400'
              : mark === 'scotoma'
                ? 'bg-rose-500'
                : mark === 'blur'
                  ? 'bg-slate-400'
                  : isGhost
                    ? 'bg-purple-200'
                    : amslerInverted
                      ? 'bg-black'
                      : 'bg-white';
          return (
            <button
              key={key}
              type="button"
              aria-label={`Sel ${key}`}
              onClick={() => toggleAmslerCell(key)}
              className={`h-[15px] w-[15px] border ${amslerInverted ? 'border-slate-600' : 'border-slate-400/70'} ${bg}`}
            />
          );
        })}
      </div>
      <span className="pointer-events-none absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-rose-600" />
    </div>
  );
}
