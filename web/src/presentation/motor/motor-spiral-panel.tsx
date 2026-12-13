'use client';

import type { MutableRefObject } from 'react';
import type { MotorSavePayload } from '@/domain/services/motor-screening-records';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { CANVAS_SIZE } from './motor-constants';
import { MotorSpiralResult } from './motor-spiral-result';
import type { useSpiralAnalysis } from './use-spiral-analysis';
import type { useSpiralDrawing } from './use-spiral-drawing';

export function MotorSpiralPanel({
  drawing,
  analysis,
  saving,
  saveError,
  lastSaveRef,
  onRetrySave,
}: {
  drawing: ReturnType<typeof useSpiralDrawing>;
  analysis: ReturnType<typeof useSpiralAnalysis>;
  saving: boolean;
  saveError: string | null;
  lastSaveRef: MutableRefObject<MotorSavePayload | null>;
  onRetrySave: () => void;
}) {
  const { spiralHand, canvasRef, pointCount, selectHand, clearStroke } = drawing;
  const { spiralRight, spiralLeft, activeSpiral, analyzeAndSaveSpiral } = analysis;

  return (
    <div className="space-y-4">
      <FrostedGlassCard padding="p-6" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy-800">
            Gambar Spiral Archimedes (Kode Warna Error &amp; FFT)
          </h2>
          <div className="flex gap-2">
            {(['right', 'left'] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => selectHand(h)}
                className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                  spiralHand === h
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-white text-navy-800'
                }`}
              >
                {h === 'right'
                  ? spiralRight
                    ? 'Kanan ✓'
                    : 'Tangan Kanan'
                  : spiralLeft
                    ? 'Kiri ✓'
                    : 'Tangan Kiri'}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-text-muted">
          Ikuti garis spiral dari pusat ke luar dalam satu tarikan halus. Hijau (&lt;6 px),
          kuning (6–14 px), merah (&gt;14 px).
        </p>
        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            onPointerDown={drawing.handlePointerDown}
            onPointerMove={drawing.handlePointerMove}
            onPointerUp={drawing.handlePointerUp}
            onPointerCancel={drawing.handlePointerUp}
            className="touch-none rounded-2xl border-2 border-sky-200 bg-white shadow-xs"
          />
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            disabled={pointCount === 0}
            onClick={clearStroke}
            className="flex-1 rounded-xl border border-slate-300 py-2.5 text-xs font-bold text-navy-800 disabled:opacity-40"
          >
            Ulangi Gambar
          </button>
          <button
            type="button"
            disabled={pointCount < 10}
            onClick={() => void analyzeAndSaveSpiral()}
            className="flex-1 rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white disabled:opacity-40"
          >
            Analisis &amp; Simpan
          </button>
        </div>
      </FrostedGlassCard>

      {activeSpiral ? (
        <MotorSpiralResult
          activeSpiral={activeSpiral}
          spiralHand={spiralHand}
          spiralRightPoints={analysis.spiralRightPoints}
          spiralLeftPoints={analysis.spiralLeftPoints}
          spiralAsym={analysis.spiralAsym}
          saving={saving}
          saveError={saveError}
          lastSaveRef={lastSaveRef}
          onRetrySave={onRetrySave}
          onRetake={clearStroke}
        />
      ) : null}
    </div>
  );
}
