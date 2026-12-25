'use client';

import { CLOCK_RUBRIC_CRITERIA } from '@/domain/services/cognitive-screening';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import type { ClockDrawingTask } from './use-clock-drawing-task';

export function ClockDrawingTaskView({ ageConfirmed, task }: { ageConfirmed: boolean; task: ClockDrawingTask }) {
  const {
    clockCanvasRef,
    clockStrokeCount,
    clockRubric,
    setClockRubric,
    handleClockPointerDown,
    handleClockPointerMove,
    handleClockPointerUp,
    undoClockStroke,
    clearClockDrawing,
    saveClockDrawing,
  } = task;
  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-base font-bold text-navy-800">
        Tes Menggambar Jam (Pukul 11:10)
      </h2>
      <p className="text-xs text-text-muted">
        Gambar lingkaran jam, angka 1–12, dan dua jarum menunjuk pukul 11:10. Aplikasi mencatat
        gerakan goresan Anda dan nilai Shulman (5 kriteria).
      </p>
      <div className="flex justify-center">
        <canvas
          ref={clockCanvasRef}
          width={270}
          height={270}
          onPointerDown={handleClockPointerDown}
          onPointerMove={handleClockPointerMove}
          onPointerUp={handleClockPointerUp}
          onPointerLeave={handleClockPointerUp}
          onPointerCancel={handleClockPointerUp}
          className="touch-none rounded-2xl border-2 border-sky-200 bg-white shadow-xs"
        />
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={clockStrokeCount === 0}
          onClick={undoClockStroke}
          className="flex-1 rounded-xl border border-slate-300 py-2 text-xs font-semibold text-navy-800 disabled:opacity-40"
        >
          Batalkan Goresan
        </button>
        <button
          type="button"
          disabled={clockStrokeCount === 0}
          onClick={clearClockDrawing}
          className="flex-1 rounded-xl border border-slate-300 py-2 text-xs font-semibold text-navy-800 disabled:opacity-40"
        >
          Bersihkan
        </button>
      </div>
      <div className="space-y-1.5 border-t border-slate-200 pt-3">
        <p className="text-xs font-bold text-navy-800">
          Nilai Sendiri Gambar Jam Anda (Shulman, 5 Kriteria):
        </p>
        {CLOCK_RUBRIC_CRITERIA.map((crit, idx) => (
          <label key={crit} className="flex items-center gap-2 text-xs text-navy-800">
            <input
              type="checkbox"
              checked={clockRubric.includes(idx)}
              onChange={(e) =>
                setClockRubric((prev) =>
                  e.target.checked ? [...prev, idx] : prev.filter((x) => x !== idx),
                )
              }
              className="rounded border-slate-300"
            />
            <span>{crit}</span>
          </label>
        ))}
      </div>
      <button
        type="button"
        disabled={!ageConfirmed || clockStrokeCount === 0}
        onClick={() => void saveClockDrawing()}
        className="w-full rounded-xl bg-sky-600 py-3 text-sm font-bold text-white disabled:opacity-50"
      >
        Analisis &amp; Simpan Gambar Jam
      </button>
    </FrostedGlassCard>
  );
}
