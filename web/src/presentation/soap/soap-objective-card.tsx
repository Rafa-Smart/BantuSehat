import type { SoapObjective } from '@/domain/entities/soap';

export interface SoapObjectiveCardProps {
  objective: SoapObjective;
}

/** Pecah ringkasan "Label: nilai" per baris; null bila bukan format itu. */
export function parseSummaryRows(summary: string): Array<{ label: string; value: string }> | null {
  const lines = summary.split('\n').map((l) => l.trim()).filter(Boolean);
  const rows = lines.map((line) => {
    const at = line.indexOf(': ');
    return at > 0 ? { label: line.slice(0, at), value: line.slice(at + 2) } : null;
  });
  return lines.length > 1 && rows.every(Boolean) ? (rows as Array<{ label: string; value: string }>) : null;
}

function SummaryRows({ summary }: { summary: string }) {
  const rows = parseSummaryRows(summary);
  if (!rows) {
    return <p className="text-sm font-semibold text-navy-900 leading-relaxed whitespace-pre-line">{summary}</p>;
  }
  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label} className="rounded-xl border border-sky-100 bg-sky-50/50 px-3 py-2">
          <dt className="text-xs font-bold text-sky-700">{row.label}</dt>
          <dd className="mt-0.5 text-sm font-semibold text-navy-900 break-words">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SoapObjectiveCard({ objective }: SoapObjectiveCardProps) {
  const hasLab = objective.labFindings.length > 0;
  const hasSkin = objective.skinFindings.length > 0;
  const hasWound = objective.woundFindings.length > 0;
  const hasSummary = objective.summary.trim().length > 0;
  const isEmpty = !hasLab && !hasSkin && !hasWound && !hasSummary;

  return (
    <article
      aria-label="Bagian SOAP: O - Objektif"
      className="p-5 bg-surface-pure border border-sky-200 rounded-2xl shadow-xs"
    >
      <div className="flex items-center gap-3 pb-3 mb-4 border-b border-sky-100">
        <div
          className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 font-bold text-sm shrink-0"
          aria-hidden="true"
        >
          O
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200 rounded">
              O
            </span>
            <h2 className="text-base font-bold text-navy-900">Hasil pemeriksaan (O)</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">Hasil cek kesehatan dan pemindaian</p>
        </div>
      </div>

      <div className="space-y-4">
        {hasSummary && (
          <div>
            <div className="text-[11px] font-bold text-sky-600 uppercase tracking-wider mb-1">
              Pemeriksaan Fisik & Tanda Vital
            </div>
            <SummaryRows summary={objective.summary.trim()} />
          </div>
        )}

        {hasLab && (
          <div>
            <div className="text-[11px] font-bold text-text-muted uppercase tracking-wider mb-1">
              Hasil laboratorium
            </div>
            <ul className="space-y-1 text-xs sm:text-sm text-text-body">
              {objective.labFindings.map((finding, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-sky-600 select-none">•</span>
                  <span>{finding}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {hasSkin && (
          <div>
            <div className="text-[11px] font-bold text-text-muted uppercase tracking-wider mb-1">
              Hasil cek kulit (DermaScan)
            </div>
            <ul className="space-y-1 text-xs sm:text-sm text-text-body">
              {objective.skinFindings.map((finding, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-sky-600 select-none">•</span>
                  <span>{finding}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {hasWound && (
          <div>
            <div className="text-[11px] font-bold text-text-muted uppercase tracking-wider mb-1">
              Hasil cek luka (WoundScan)
            </div>
            <ul className="space-y-1 text-xs sm:text-sm text-text-body">
              {objective.woundFindings.map((finding, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-sky-600 select-none">•</span>
                  <span>{finding}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {isEmpty && (
          <p className="text-xs sm:text-sm text-text-muted italic">
            Belum ada hasil pemindaian atau temuan objektif yang tercatat.
          </p>
        )}
      </div>
    </article>
  );
}
