'use client';

import { useMemo } from 'react';
import { frameAt, parseReplaySteps, replayTimeline, splitReplay, splitStim, type ReplayStep } from '@/domain/early-detection/replay-sheet';
import type { SoapAnswerSection } from '@/domain/entities/soap';
import { ReplayStage } from './soap-replay-stage';
import { useReplayClock } from './use-replay-clock';

const BTN = 'rounded-xl border border-sky-200 bg-white px-3.5 py-1.5 text-xs font-bold text-sky-800 transition hover:bg-sky-100';

const LABEL: Record<string, (payload: string) => string> = {
  pvt: () => 'Lampu hijau muncul',
  stroop: (p) => `Kata ${p}`,
  trail: (p) => `Ketuk titik ${p}`,
  words: (p) => `Hafalkan: ${p.replace(/\|/g, ', ')}`,
  math: (p) => p.split('|')[0] ?? '',
  free: () => 'Kata yang diingat sendiri',
  pick: () => 'Kenali kembali dari daftar kata',
  digits: (p) => `Urutan ${p.split('|')[0]}: ${p.split('|')[1] ?? ''}`,
  sdmt: (p) => `Simbol ${p}`,
};

function plain(step: ReplayStep): string {
  const { kind, payload } = splitStim(step.stim);
  return LABEL[kind]?.(payload) ?? payload;
}

function Answer({ step }: { step: ReplayStep }) {
  const tone = step.ok === undefined ? 'text-navy-800' : step.ok ? 'text-emerald-700' : 'text-rose-700';
  return (
    <p className="rounded-2xl bg-white px-4 py-2 text-center text-sm font-semibold ring-1 ring-slate-200">
      Jawaban pasien: <strong>{(step.resp ?? '—').replace(/\|/g, ', ')}</strong>
      {step.rtMs !== undefined && <span className="text-text-muted"> · {step.rtMs} ms</span>}
      {step.ok !== undefined && <strong className={tone}> · {step.ok ? 'Benar' : 'Salah'}</strong>}
    </p>
  );
}

/** Rekaman tes: kartu tes yang sama dengan yang dilihat pasien, dimainkan ulang dari data jawabannya (bukan video). */
export function SoapReplayPlayer({ section }: { section: SoapAnswerSection }) {
  const { steps, nodes } = useMemo(() => splitReplay(parseReplaySteps(section.rows)), [section.rows]);
  const timeline = useMemo(() => replayTimeline(steps), [steps]);
  const endMs = (timeline[timeline.length - 1]?.respAtMs ?? 0) + 600;
  const clock = useReplayClock(endMs);
  const frame = frameAt(timeline, clock.clock);
  const current = steps[frame.index];
  return (
    <div className="mt-3 space-y-3 rounded-2xl border border-sky-100 bg-sky-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-navy-900">Rekaman tes · {steps.length} langkah</p>
        <div className="flex gap-2">
          <button type="button" onClick={clock.playing ? clock.pause : clock.play} className={BTN}>{clock.playing ? '⏸ Jeda' : '▶ Putar'}</button>
          <button type="button" onClick={clock.restart} className={BTN}>↻ Dari awal</button>
        </div>
      </div>
      <ReplayStage steps={steps} nodes={nodes} frame={frame} />
      {current && frame.answered && <Answer step={current} />}
      <input
        type="range"
        min={0}
        max={endMs}
        value={Math.round(clock.clock)}
        onChange={(e) => clock.seek(Number(e.target.value))}
        aria-label="Posisi rekaman"
        className="w-full accent-sky-600"
      />
      {frame.index >= 0 && <p className="text-center text-xs text-text-muted">Langkah {frame.index + 1} dari {steps.length}</p>}
      <details>
        <summary className="cursor-pointer text-xs font-bold text-sky-800">Daftar langkah</summary>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-xs">
          {steps.map((s, i) => (
            <li key={i}>{plain(s)} → {(s.resp ?? '—').replace(/\|/g, ', ')}{s.rtMs !== undefined && ` (${s.rtMs} ms)`}{s.ok !== undefined && (s.ok ? ' · Benar' : ' · Salah')}</li>
          ))}
        </ol>
      </details>
    </div>
  );
}
