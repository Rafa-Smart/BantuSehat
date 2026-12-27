'use client';

import { isReadyPhase } from '@/domain/early-detection/guided-steps';
import { spiralSvgMarkup } from '@/domain/early-detection/trace-svg';
import type { MotorSavePayload } from '@/domain/services/motor-screening-records';
import { GuidedGate } from '@/presentation/early-detection/guided/guided-gate';
import { GuidedProgress } from '@/presentation/early-detection/guided/guided-progress';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { TestGuideCard } from '@/presentation/components/test-guide-card';
import { GUIDED_BRIEFS } from '@/domain/early-detection/guided-steps';
import { CANVAS_SIZE } from './motor-constants';
import { MotorSpiralResult } from './motor-spiral-result';
import type { useSpiralAnalysis } from './use-spiral-analysis';
import type { useSpiralDrawing } from './use-spiral-drawing';

const svgUri = (points: Parameters<typeof spiralSvgMarkup>[0]) => `data:image/svg+xml;utf8,${encodeURIComponent(spiralSvgMarkup(points, CANVAS_SIZE))}`;

export function MotorSpiralPanel({
  drawing,
  analysis,
  saving,
  saveError,
  lastSave,
  onRetrySave,
}: {
  drawing: ReturnType<typeof useSpiralDrawing>;
  analysis: ReturnType<typeof useSpiralAnalysis>;
  saving: boolean;
  saveError: string | null;
  lastSave: MotorSavePayload | null;
  onRetrySave: () => void;
}) {
  const { guided, spiralHand, canvasRef, pointCount, clearStroke } = drawing;
  const { spiralRight, spiralLeft, analyzeAndSaveSpiral, traces } = analysis;
  const brief = GUIDED_BRIEFS.spiral;
  const hand = spiralHand === 'right' ? 'kanan' : 'kiri';

  const restart = () => {
    analysis.resetAnalysis();
    guided.reset();
    clearStroke();
  };

  return (
    <div className="space-y-4">
      <GuidedProgress kind="hand" phase={guided.phase} />

      {isReadyPhase(guided.phase) ? (
        <GuidedGate test="spiral" side={spiralHand} onReady={guided.advance} />
      ) : guided.phase === 'done' && spiralRight && spiralLeft ? (
        <div className="space-y-4">
          {[
            ['right', spiralRight, analysis.spiralRightPoints, traces.right],
            ['left', spiralLeft, analysis.spiralLeftPoints, traces.left],
          ].map(([h, summary, count, trace]) => (
            <MotorSpiralResult
              key={String(h)}
              trace={trace ? svgUri(trace as NonNullable<typeof traces.right>) : undefined}
              activeSpiral={summary as NonNullable<typeof spiralRight>}
              spiralHand={h as 'right' | 'left'}
              spiralRightPoints={h === 'right' ? (count as number) : analysis.spiralRightPoints}
              spiralLeftPoints={h === 'left' ? (count as number) : analysis.spiralLeftPoints}
              spiralAsym={analysis.spiralAsym}
              saving={saving}
              saveError={saveError}
              lastSave={lastSave}
              onRetrySave={onRetrySave}
              onRetake={restart}
            />
          ))}
        </div>
      ) : (
        <>
          <TestGuideCard id="spiral" compact />
          <FrostedGlassCard padding="p-6 sm:p-8" className="space-y-4">
            <header className="space-y-1">
              <p className="text-xs font-bold text-sky-700">Tangan {hand} · langkah {spiralHand === 'right' ? 1 : 2} dari 2</p>
              <h2 className="text-xl font-extrabold text-navy-900">Tes Gambar Spiral (Mengukur Getaran Tangan)</h2>
              <p className="text-sm leading-relaxed text-text-muted">
                Gambar dengan tangan {hand}. {brief.actions[1]} Hijau (&lt;6 px), kuning (6–14 px), merah (&gt;14 px) menunjukkan seberapa jauh goresan melenceng.
              </p>
              <p className="text-sm text-text-muted"><strong className="text-navy-800">Mengapa: </strong>{brief.why}</p>
            </header>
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
            {saveError ? <p className="text-xs font-semibold text-rose-700">{saveError}</p> : null}
            <div className="flex gap-3">
              <button type="button" disabled={pointCount === 0} onClick={clearStroke} className="flex-1 rounded-2xl border-2 border-slate-300 py-3 text-sm font-bold text-navy-800 disabled:opacity-40">
                Ulangi gambar
              </button>
              <button type="button" disabled={pointCount < 10 || saving} onClick={() => void analyzeAndSaveSpiral()} className="flex-1 rounded-2xl bg-navy-800 py-3 text-sm font-bold text-white disabled:opacity-40">
                {spiralHand === 'right' ? 'Analisis & simpan, lanjut tangan kiri' : 'Analisis & simpan, lihat hasil'}
              </button>
            </div>
          </FrostedGlassCard>
        </>
      )}
    </div>
  );
}
