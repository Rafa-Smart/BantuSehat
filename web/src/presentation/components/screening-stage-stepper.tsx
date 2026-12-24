'use client';

import { useState } from 'react';
import { FrostedGlassCard } from './frosted-glass-card';
import type { MethodologyReference, ScreeningStage } from './screening-flow-types';

function ScreeningMethodologyPanel({
  methodology,
  onClose,
}: {
  methodology: MethodologyReference;
  onClose: () => void;
}) {
  return (
    <FrostedGlassCard padding="p-5" className="space-y-3 border-sky-200 bg-sky-50/50">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
            Dasar Ilmiah & Batasan
          </p>
          <h3 className="text-base font-bold text-navy-800">{methodology.title}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold text-text-muted hover:text-navy-800"
        >
          Tutup
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-sky-200/70 bg-white p-3">
          <p className="text-xs font-bold text-navy-800">Cara Tes</p>
          <p className="mt-1 text-xs leading-relaxed text-text-body">
            {methodology.protocolSummary}
          </p>
        </div>
        <div className="rounded-xl border border-sky-200/70 bg-white p-3">
          <p className="text-xs font-bold text-navy-800">Cara Menghitung Hasil</p>
          <p className="mt-1 text-xs leading-relaxed text-text-body">
            {methodology.metricNotes}
          </p>
        </div>
        <div className="rounded-xl border border-sky-200/70 bg-white p-3">
          <p className="text-xs font-bold text-navy-800">Batas Hasil (Bukan Diagnosis)</p>
          <p className="mt-1 text-xs leading-relaxed text-text-body">
            {methodology.limitations}
          </p>
        </div>
      </div>
      {methodology.validationStatus ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-xs font-bold text-amber-900">Seberapa Teruji Versi BantuSehat</p>
          <p className="mt-1 text-xs leading-relaxed text-amber-900">
            {methodology.validationStatus}
          </p>
        </div>
      ) : null}
      <div>
        <p className="text-xs font-bold text-navy-800">Sumber Ilmiah</p>
        <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-text-muted">
          {methodology.citations.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
    </FrostedGlassCard>
  );
}

export function ScreeningStageStepper({
  current,
  methodology,
  includePractice = true,
}: {
  current: ScreeningStage;
  methodology?: MethodologyReference;
  includePractice?: boolean;
}) {
  const [showMethod, setShowMethod] = useState(false);
  const steps: Array<{ id: ScreeningStage; label: string }> = includePractice
    ? [
        { id: 'prepare', label: 'Siap' },
        { id: 'practice', label: 'Latihan' },
        { id: 'active', label: 'Uji' },
        { id: 'result', label: 'Hasil' },
      ]
    : [
        { id: 'prepare', label: 'Siap' },
        { id: 'active', label: 'Uji' },
        { id: 'result', label: 'Hasil' },
      ];
  const currentIdx = steps.findIndex((s) => s.id === current);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200/80 bg-white/95 px-4 py-3 shadow-xs">
        <ol className="flex flex-1 items-center gap-2" aria-label="Tahapan pemeriksaan">
          {steps.map((step, idx) => {
            const active = idx === currentIdx;
            const done = idx < currentIdx;
            return (
              <li key={step.id} className="flex flex-1 items-center gap-2 last:flex-none">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    active
                      ? 'bg-navy-800 text-white'
                      : done
                        ? 'bg-sky-600 text-white'
                        : 'bg-sky-100 text-text-muted'
                  }`}
                >
                  {done ? '✓' : idx + 1}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    active ? 'text-navy-800' : 'text-text-muted'
                  }`}
                >
                  {step.label}
                </span>
                {idx + 1 < steps.length ? (
                  <span
                    className={`h-0.5 flex-1 rounded-full ${
                      done ? 'bg-sky-500' : 'bg-sky-100'
                    }`}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
        {methodology ? (
          <button
            type="button"
            onClick={() => setShowMethod((v) => !v)}
            className="rounded-xl bg-sky-100 px-3 py-1.5 text-xs font-bold text-navy-800 transition hover:bg-sky-200"
          >
            {showMethod ? 'Tutup Penjelasan' : 'Cara Kerja & Sumber'}
          </button>
        ) : null}
      </div>

      {showMethod && methodology ? (
        <ScreeningMethodologyPanel methodology={methodology} onClose={() => setShowMethod(false)} />
      ) : null}
    </div>
  );
}
