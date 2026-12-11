'use client';

import type { MutableRefObject } from 'react';
import type { MotorSavePayload } from '@/domain/services/motor-screening-records';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { MotorTappingResult } from './motor-tapping-result';
import type { useTappingSession } from './use-tapping-session';

export function MotorTappingPanel({
  tapping,
  saving,
  saveError,
  lastSaveRef,
  onRetrySave,
}: {
  tapping: ReturnType<typeof useTappingSession>;
  saving: boolean;
  saveError: string | null;
  lastSaveRef: MutableRefObject<MotorSavePayload | null>;
  onRetrySave: () => void;
}) {
  const { tapHand, tapRunning, tapRight, tapLeft, activeTap, expectedPad, recordTap, startTapping } = tapping;

  return (
    <div className="space-y-4">
      <FrostedGlassCard padding="p-6" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy-800">
            Finger Tapping Test (10 Detik · Dual-Pad)
          </h2>
          <div className="flex gap-2">
            {(['right', 'left'] as const).map((h) => (
              <button
                key={h}
                type="button"
                disabled={tapRunning}
                onClick={() => tapping.setTapHand(h)}
                className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                  tapHand === h
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-white text-navy-800'
                }`}
              >
                {h === 'right'
                  ? tapRight
                    ? 'Kanan ✓'
                    : 'Tangan Kanan'
                  : tapLeft
                    ? 'Kiri ✓'
                    : 'Tangan Kiri'}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-text-muted">
          Klik PAD KIRI dan PAD KANAN secara bergantian secepat dan stabil mungkin selama 10 detik.
        </p>
        {!tapRunning ? (
          <button
            type="button"
            onClick={startTapping}
            className="w-full rounded-xl bg-sky-600 py-3 text-sm font-bold text-white hover:bg-sky-700"
          >
            Mulai Tapping 10 Detik ({tapHand === 'right' ? 'Kanan' : 'Kiri'})
          </button>
        ) : (
          <div className="space-y-3">
            <div className="flex justify-between text-sm font-bold">
              <span className="text-rose-600">Sisa: {tapping.tapRemaining} detik</span>
              <span className="text-navy-800">Total: {tapping.tapCount} ketukan</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => recordTap(0)}
                className={`h-32 rounded-2xl text-base font-extrabold text-white transition ${
                  expectedPad === 0 ? 'bg-sky-600 ring-4 ring-sky-200' : 'bg-navy-800'
                }`}
              >
                PAD KIRI
              </button>
              <button
                type="button"
                onClick={() => recordTap(1)}
                className={`h-32 rounded-2xl text-base font-extrabold text-white transition ${
                  expectedPad === 1 ? 'bg-teal-600 ring-4 ring-teal-200' : 'bg-navy-800'
                }`}
              >
                PAD KANAN
              </button>
            </div>
          </div>
        )}
      </FrostedGlassCard>

      {activeTap ? (
        <MotorTappingResult
          activeTap={activeTap}
          tapHand={tapHand}
          tapAsym={tapping.tapAsym}
          saving={saving}
          saveError={saveError}
          lastSaveRef={lastSaveRef}
          onRetrySave={onRetrySave}
          onRetake={startTapping}
        />
      ) : null}
    </div>
  );
}
