import type { SoapObjective } from '@/domain/entities/soap';

export interface SoapObjectiveCardProps {
  objective: SoapObjective;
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
      className="p-5 bg-surfacePure border border-sky200 rounded-2xl shadow-xs"
    >
      <div className="flex items-center gap-3 pb-3 mb-4 border-b border-sky100">
        <div
          className="w-10 h-10 rounded-xl bg-amber50 border border-amber200 flex items-center justify-center text-amber600 font-bold text-sm shrink-0"
          aria-hidden="true"
        >
          O
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 text-[10px] font-extrabold text-amber700 bg-amber50 border border-amber200 rounded">
              O
            </span>
            <h2 className="text-base font-bold text-navy900">Objektif</h2>
          </div>
          <p className="text-xs text-textMuted mt-0.5">Temuan pemeriksaan fisik dan hasil pemindaian</p>
        </div>
      </div>

      <div className="space-y-4">
        {hasSummary && (
          <div>
            <div className="text-[11px] font-bold text-sky600 uppercase tracking-wider mb-1">
              Pemeriksaan Fisik & Tanda Vital
            </div>
            <p className="text-sm font-semibold text-navy900 leading-relaxed">
              {objective.summary.trim()}
            </p>
          </div>
        )}

        {hasLab && (
          <div>
            <div className="text-[11px] font-bold text-textMuted uppercase tracking-wider mb-1">
              Temuan Laboratorium (LOINC)
            </div>
            <ul className="space-y-1 text-xs sm:text-sm text-textBody">
              {objective.labFindings.map((finding, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-sky600 select-none">•</span>
                  <span>{finding}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {hasSkin && (
          <div>
            <div className="text-[11px] font-bold text-textMuted uppercase tracking-wider mb-1">
              Temuan Skrining Kulit Berbantuan AI (DermaScan)
            </div>
            <ul className="space-y-1 text-xs sm:text-sm text-textBody">
              {objective.skinFindings.map((finding, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-sky600 select-none">•</span>
                  <span>{finding}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {hasWound && (
          <div>
            <div className="text-[11px] font-bold text-textMuted uppercase tracking-wider mb-1">
              Temuan Luka (WoundScan)
            </div>
            <ul className="space-y-1 text-xs sm:text-sm text-textBody">
              {objective.woundFindings.map((finding, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-sky600 select-none">•</span>
                  <span>{finding}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {isEmpty && (
          <p className="text-xs sm:text-sm text-textMuted italic">
            Belum ada hasil pemindaian atau temuan objektif yang tercatat.
          </p>
        )}
      </div>
    </article>
  );
}
