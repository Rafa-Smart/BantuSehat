'use client';

import { ScreeningPracticeBanner } from '@/presentation/components/screening-flow-shell';
import { TrailStage } from '../stages/trail-stage';
import { CognitiveTestCard, PRACTICE_BUTTON, START_BUTTON } from './cognitive-test-card';
import type { TrailMakingTask } from './use-trail-making-task';

export function TrailMakingTaskView({ ageConfirmed, partB, task }: { ageConfirmed: boolean; partB: boolean; task: TrailMakingTask }) {
  const { tmtActive, tmtPractice, tmtIsPartB, tmtTargetSeq, tmtNodes, tmtNextIdx, tmtErrors } = task;
  const running = tmtActive && tmtIsPartB === partB;
  return (
    <CognitiveTestCard
      title={partB ? 'Tes Sambung Titik B (1–A–2–B … 8–H)' : 'Tes Sambung Titik A (1–15)'}
      hint={partB ? 'Ketuk 16 lingkaran bergantian angka dan huruf: 1 → A → 2 → B … → 8 → H.' : 'Ketuk 15 lingkaran bernomor 1 sampai 15 secara berurutan.'}
    >
      {!running ? (
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={!ageConfirmed} onClick={() => task.startTmt(partB, true)} className={PRACTICE_BUTTON}>
            Latihan 4 titik
          </button>
          <button type="button" disabled={!ageConfirmed} onClick={() => task.startTmt(partB, false)} className={START_BUTTON}>
            {partB ? 'Mulai Sambung Titik B (16 titik)' : 'Mulai Sambung Titik A (15 titik)'}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {tmtPractice ? (
            <ScreeningPracticeBanner message="Latihan 4 titik · Setelah selesai, tes utama langsung dimulai." onSkip={() => task.startTmt(partB, false)} />
          ) : null}
          <div className="flex items-center justify-between text-base font-bold text-navy-800">
            <span className="text-sky-700">Target berikutnya: {tmtTargetSeq[tmtNextIdx]}</span>
            <span>
              {tmtNextIdx}/{tmtTargetSeq.length} · Salah: {tmtErrors}
            </span>
          </div>
          <TrailStage nodes={tmtNodes} doneCount={tmtNextIdx} onTap={(label) => void task.tapTmtNode(label)} />
        </div>
      )}
    </CognitiveTestCard>
  );
}
