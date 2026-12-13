'use client';

import {
  SCAN_TRACE_STATUS_LABELS,
  SCAN_TRACE_STEP_LABELS,
  type ScanTraceStep,
} from '@/domain/scanner/scan-trace';

interface ScanTracePanelProps {
  steps: readonly ScanTraceStep[];
}

/** Menampilkan langkah analisis yang benar-benar dijalankan, agar hasil dapat ditelusuri. */
export function ScanTracePanel({ steps }: ScanTracePanelProps) {
  if (steps.length === 0) return null;
  return (
    <details className="rounded-xl border border-sky-200 bg-white/80 p-3 text-xs text-text-body">
      <summary className="cursor-pointer font-semibold text-navy-800">
        Langkah analisis ({steps.length})
      </summary>
      <ol className="mt-2 space-y-1.5">
        {steps.map((step) => (
          <li key={step.index} className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-semibold">{step.index}. {SCAN_TRACE_STEP_LABELS[step.name] ?? step.name}</span>
            <span className="text-text-muted">[{SCAN_TRACE_STATUS_LABELS[step.status]}]</span>
            {step.detail && <span className="text-text-muted">— {step.detail}</span>}
          </li>
        ))}
      </ol>
    </details>
  );
}
