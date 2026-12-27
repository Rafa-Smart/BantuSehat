'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { parseReplaySteps, replayTimeline, type ReplayStep } from '@/domain/early-detection/replay-sheet';
import type { SoapAnswerSection } from '@/domain/entities/soap';

const TICK_MS = 60;

function lastShown(timeline: readonly { stimAtMs: number }[], clock: number): number {
  let index = -1;
  timeline.forEach((m, i) => { if (m.stimAtMs <= clock) index = i; });
  return index;
}

function Stage({ step, answered }: { step: ReplayStep | undefined; answered: boolean }) {
  if (!step) return <p className="py-8 text-center text-xs text-text-muted">Tekan Putar untuk melihat tes sebagaimana dijalani pasien.</p>;
  return (
    <div className="space-y-2 py-4 text-center" aria-live="polite">
      <p className="text-3xl font-extrabold" style={step.ink ? { color: step.ink } : undefined}>{step.stim}</p>
      <p className="min-h-6 text-sm">
        {answered && (
          <span className="rounded-full bg-white px-3 py-1 font-semibold ring-1 ring-slate-200">
            {step.resp ?? '—'}
            {step.rtMs !== undefined && ` · ${step.rtMs} ms`}
            {step.ok !== undefined && <strong className={step.ok ? ' text-emerald-700' : ' text-rose-700'}>{step.ok ? ' · Benar' : ' · Salah'}</strong>}
          </span>
        )}
      </p>
    </div>
  );
}

/** Memutar ulang tes dari data kejadian: stimulus tampil, jawaban pasien muncul sesuai waktu reaksi nyata. */
export function SoapReplayPlayer({ section }: { section: SoapAnswerSection }) {
  const steps = useMemo(() => parseReplaySteps(section.rows), [section.rows]);
  const timeline = useMemo(() => replayTimeline(steps), [steps]);
  const endMs = (timeline[timeline.length - 1]?.respAtMs ?? 0) + 400;
  const [clock, setClock] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };
  useEffect(() => stop, []);

  function play() {
    stop();
    const startedAt = performance.now();
    setClock(0);
    setPlaying(true);
    timer.current = setInterval(() => {
      const elapsed = performance.now() - startedAt;
      if (elapsed >= endMs) { stop(); setPlaying(false); setClock(endMs); } else setClock(elapsed);
    }, TICK_MS);
  }

  const index = clock === null ? -1 : lastShown(timeline, clock);
  return (
    <div className="mt-3 rounded-lg border border-sky-100 bg-sky-50/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-navy-900">Putar ulang tes ({steps.length} langkah)</p>
        <button type="button" onClick={play} className="rounded-md border border-sky-200 bg-white px-3 py-1 text-xs font-bold text-sky-800 hover:bg-sky-100">
          {playing ? '↻ Ulangi' : '▶ Putar'}
        </button>
      </div>
      <Stage step={steps[index]} answered={index >= 0 && clock !== null && clock >= (timeline[index]?.respAtMs ?? Infinity)} />
      {index >= 0 && <p className="text-center text-[11px] text-text-muted">Langkah {index + 1} dari {steps.length}</p>}
      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] font-bold text-sky-800">Daftar langkah</summary>
        <ol className="mt-1 space-y-0.5 text-[11px]">
          {steps.map((s, i) => (
            <li key={i}><span style={s.ink ? { color: s.ink, fontWeight: 700 } : undefined}>{s.stim}</span> → {s.resp ?? '—'}{s.rtMs !== undefined && ` (${s.rtMs} ms)`}{s.ok !== undefined && (s.ok ? ' · Benar' : ' · Salah')}</li>
          ))}
        </ol>
      </details>
    </div>
  );
}
