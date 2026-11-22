import type { SoapSubjective } from '@/domain/entities/soap';
import { formatPainScaleLabel } from '@/domain/entities/soap';

export interface SoapSubjectiveCardProps {
  subjective: SoapSubjective;
}

export function SoapSubjectiveCard({ subjective }: SoapSubjectiveCardProps) {
  const painLabel = formatPainScaleLabel(subjective.painScale);
  const durationText =
    subjective.durationDays != null
      ? `${subjective.durationDays} hari`
      : 'Belum tercatat';

  return (
    <article
      aria-label="Bagian SOAP: S - Subjektif"
      className="p-5 bg-surfacePure border border-sky200 rounded-2xl shadow-xs"
    >
      <div className="flex items-center gap-3 pb-3 mb-4 border-b border-sky100">
        <div
          className="w-10 h-10 rounded-xl bg-sky50 border border-sky200 flex items-center justify-center text-sky600 font-bold text-sm shrink-0"
          aria-hidden="true"
        >
          S
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 text-[10px] font-extrabold text-sky600 bg-sky50 border border-sky200 rounded">
              S
            </span>
            <h2 className="text-base font-bold text-navy900">Subjektif</h2>
          </div>
          <p className="text-xs text-textMuted mt-0.5">Keluhan utama dan riwayat penyakit</p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <div className="text-[11px] font-bold text-sky600 uppercase tracking-wider mb-0.5">
            Keluhan Utama
          </div>
          <p className="text-sm font-semibold text-navy900">
            {subjective.chiefComplaint.trim().length > 0
              ? subjective.chiefComplaint.trim()
              : 'Belum tercatat'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 py-2 px-3 bg-slate-50 rounded-xl border border-slate-100 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-textMuted">Skala Nyeri:</span>
            <span className="font-semibold text-navy900">
              {subjective.painScale != null ? `${subjective.painScale}/10` : 'Belum tercatat'}
            </span>
            {subjective.painScale != null && (
              <span className="text-[11px] font-medium text-amber700 bg-amber50 px-1.5 py-0.5 rounded border border-amber200">
                {painLabel.text}
              </span>
            )}
          </div>
          <span className="text-slate-300">•</span>
          <div className="flex items-center gap-1.5">
            <span className="text-textMuted">Durasi:</span>
            <span className="font-semibold text-navy900">{durationText}</span>
          </div>
        </div>

        {subjective.consultationSummary && subjective.consultationSummary.trim().length > 0 && (
          <div>
            <div className="text-[11px] font-bold text-sky600 uppercase tracking-wider mb-0.5">
              Ringkasan Anamnesis
            </div>
            <p className="text-xs sm:text-sm text-textBody leading-relaxed">
              {subjective.consultationSummary.trim()}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}
