'use client';

import {
  SCAN_EXPLANATION_SOURCE_LABELS,
  type ScanExplanation,
} from '@/domain/scanner/scan-explanation';

interface ScanExplanationPanelProps {
  explanation?: ScanExplanation;
}

/** Penjelasan hasil yang deskriptif; setiap butir diberi label apakah dari AI, aturan sistem, atau isian Anda. */
export function ScanExplanationPanel({ explanation }: ScanExplanationPanelProps) {
  if (!explanation) return null;
  return (
    <section
      aria-label="Penjelasan hasil"
      className="rounded-xl border border-sky-200 bg-white/80 p-4 text-sm text-text-body space-y-4"
    >
      <h3 className="font-semibold text-navy-800">Penjelasan hasil</h3>
      {explanation.notice && <p className="text-xs text-text-muted">{explanation.notice}</p>}
      {explanation.sections.map((section) => (
        <div key={section.id}>
          <h4 className="text-xs font-bold uppercase tracking-wide text-navy-800">{section.title}</h4>
          <ul className="mt-1 space-y-1.5">
            {section.items.map((item, idx) => (
              <li key={idx} className="flex flex-wrap items-baseline gap-x-2">
                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-navy-800">
                  {SCAN_EXPLANATION_SOURCE_LABELS[item.source]}
                </span>
                <span>{item.text}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
