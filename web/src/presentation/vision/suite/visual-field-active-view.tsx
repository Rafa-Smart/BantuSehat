'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import type { VisualFieldSession } from './use-visual-field-session';

export function VisualFieldActiveView({ session }: { session: VisualFieldSession }) {
  const {
    vfEye,
    vfRunning,
    vfTrialIdx,
    vfCurrentItem,
    vfFixFlash,
    vfRightSummary,
    startVisualField,
    tapVisualField,
  } = session;

  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-lg font-bold text-navy-800">
        Tes Luas Pandangan Tengah (20 Kali · 4 Sudut)
      </h2>
      <p className="text-xs text-text-muted">
        Fokus pada tanda + di tengah. Klik &quot;Kilat Terlihat!&quot; saat titik muncul di sudut, atau &quot;Tanda + Biru&quot; jika tanda + pusat berkedip biru.
      </p>
      <div className="relative h-72 rounded-2xl bg-slate-900 sm:h-96">
        <span
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl font-bold transition ${
            vfFixFlash ? 'scale-125 text-cyan-300' : 'text-white'
          }`}
        >
          +
        </span>
        {vfCurrentItem?.kind === 'stimulus' && vfCurrentItem.quadrant ? (
          <span
            className={`absolute h-6 w-6 rounded-full bg-amber-300 ${
              vfCurrentItem.dimStimulus ? 'opacity-55' : 'opacity-100'
            }`}
            style={{
              top: vfCurrentItem.quadrant.startsWith('upper')
                ? vfCurrentItem.outerRing
                  ? '18px'
                  : '54px'
                : undefined,
              bottom: vfCurrentItem.quadrant.startsWith('lower')
                ? vfCurrentItem.outerRing
                  ? '18px'
                  : '54px'
                : undefined,
              left: vfCurrentItem.quadrant.endsWith('left')
                ? vfCurrentItem.outerRing
                  ? '22px'
                  : '64px'
                : undefined,
              right: vfCurrentItem.quadrant.endsWith('right')
                ? vfCurrentItem.outerRing
                  ? '22px'
                  : '64px'
                : undefined,
            }}
          />
        ) : null}
      </div>
      {!vfRunning ? (
        <button
          type="button"
          onClick={() => startVisualField(vfEye)}
          className="w-full rounded-xl bg-navy-800 px-4 py-4 text-base font-bold text-white hover:bg-navy-700"
        >
          {vfEye === 0
            ? 'Mulai Mata Kanan (20 Kali)'
            : `Lanjut Mata Kiri (Kanan terlewat ${vfRightSummary?.missedCount ?? 0})`}
        </button>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => tapVisualField(false)}
            className="col-span-2 rounded-xl bg-amber-400 px-4 py-4 text-base font-extrabold text-slate-950 hover:bg-amber-300"
          >
            Kilat Terlihat! ({vfTrialIdx + 1}/20)
          </button>
          <button
            type="button"
            onClick={() => tapVisualField(true)}
            className="rounded-xl border border-cyan-400 bg-cyan-50 px-3 py-4 text-sm font-bold text-cyan-900 hover:bg-cyan-100"
          >
            Tanda + Biru
          </button>
        </div>
      )}
    </FrostedGlassCard>
  );
}
