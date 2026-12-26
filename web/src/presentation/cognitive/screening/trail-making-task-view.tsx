'use client';

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { ScreeningPracticeBanner } from '@/presentation/components/screening-flow-shell';
import type { TrailMakingTask } from './use-trail-making-task';

export function TrailMakingTaskView({
  ageConfirmed,
  partB,
  task,
}: {
  ageConfirmed: boolean;
  partB: boolean;
  task: TrailMakingTask;
}) {
  const { tmtActive, tmtPractice, tmtIsPartB, tmtTargetSeq, tmtNodes, tmtNextIdx, tmtErrors } = task;
  return (
    <FrostedGlassCard padding="p-6" className="space-y-4">
      <h2 className="text-base font-bold text-navy-800">
        {partB
          ? 'Tes Sambung Titik B (1–A–2–B ... 8–H)'
          : 'Tes Sambung Titik A (1–15)'}
      </h2>
      {!(tmtActive && tmtIsPartB === partB) ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!ageConfirmed}
            onClick={() => task.startTmt(partB, true)}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-navy-800 disabled:opacity-50"
          >
            Latihan 4 Titik
          </button>
          <button
            type="button"
            disabled={!ageConfirmed}
            onClick={() => task.startTmt(partB, false)}
            className="rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"
          >
            {partB ? 'Mulai Sambung Titik B (16 Titik)' : 'Mulai Sambung Titik A (15 Titik)'}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {tmtPractice ? (
            <ScreeningPracticeBanner
              message="Latihan 4 titik · Setelah selesai, tes utama langsung dimulai."
              onSkip={() => task.startTmt(partB, false)}
            />
          ) : null}
          <div className="flex items-center justify-between text-base font-bold text-navy-800">
            <span className="text-sky-700">Target berikutnya: {tmtTargetSeq[tmtNextIdx]}</span>
            <span>
              {tmtNextIdx}/{tmtTargetSeq.length} · Salah: {tmtErrors}
            </span>
          </div>
          <div className="relative h-[26rem] w-full overflow-hidden rounded-2xl border border-sky-200 bg-slate-50/90 sm:h-[34rem]">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              {tmtNodes.slice(0, tmtNextIdx).map((node, i) => {
                if (i === 0) return null;
                const prev = tmtNodes[i - 1]!;
                return (
                  <line
                    key={`${prev.label}-${node.label}`}
                    x1={prev.nx * 100}
                    y1={prev.ny * 100}
                    x2={node.nx * 100}
                    y2={node.ny * 100}
                    stroke="#0284c7"
                    strokeWidth={0.8}
                  />
                );
              })}
            </svg>
            {tmtNodes.map((node, i) => {
              const done = i < tmtNextIdx;
              return (
                <button
                  key={node.label}
                  type="button"
                  onClick={() => void task.tapTmtNode(node.label)}
                  style={{
                    left: `${node.nx * 100}%`,
                    top: `${node.ny * 100}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`absolute flex h-14 w-14 items-center justify-center rounded-full border-2 text-base font-extrabold shadow-xs transition ${
                    done
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-navy-800 bg-white text-navy-800 hover:bg-sky-50'
                  }`}
                >
                  {node.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </FrostedGlassCard>
  );
}
