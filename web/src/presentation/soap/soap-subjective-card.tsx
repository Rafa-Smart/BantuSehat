import type { SoapSubjective } from '@/domain/entities/soap';
import { formatPainScaleLabel } from '@/domain/entities/soap';

export interface SoapSubjectiveCardProps {
  subjective: SoapSubjective;
}

export function SoapSubjectiveCard({ subjective }: SoapSubjectiveCardProps) {
  const painLabel = formatPainScaleLabel(subjective.painScale);
  const hasPain = subjective.painScale != null;
  const hasDuration = subjective.durationDays != null;

  return (
    <article
      aria-label="Bagian SOAP: S - Subjektif"
      className="p-5 bg-surface-pure border border-sky-200 rounded-2xl shadow-xs"
    >
      <div className="flex items-center gap-3 pb-3 mb-4 border-b border-sky-100">
        <div
          className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 font-bold text-sm shrink-0"
          aria-hidden="true"
        >
          S
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 text-[10px] font-extrabold text-sky-600 bg-sky-50 border border-sky-200 rounded">
              S
            </span>
            <h2 className="text-base font-bold text-navy-900">Keluhan Anda (S)</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">Apa yang Anda rasakan dan riwayat sakit</p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <div className="text-[11px] font-bold text-sky-600 uppercase tracking-wider mb-0.5">
            Keluhan Utama
          </div>
          <p className="text-sm font-semibold text-navy-900">
            {subjective.chiefComplaint.trim().length > 0
              ? subjective.chiefComplaint.trim()
              : 'Belum tercatat'}
          </p>
        </div>

        {(hasPain || hasDuration) && (
          <div className="flex flex-wrap items-center gap-2 py-2 px-3 bg-slate-50 rounded-xl border border-slate-100 text-xs">
            {hasPain && (
              <div className="flex items-center gap-1.5">
                <span className="text-text-muted">Tingkat nyeri:</span>
                <span className="font-semibold text-navy-900">{`${subjective.painScale}/10`}</span>
                <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                  {painLabel.text}
                </span>
              </div>
            )}
            {hasPain && hasDuration && <span className="text-slate-300">•</span>}
            {hasDuration && (
              <div className="flex items-center gap-1.5">
                <span className="text-text-muted">Sudah berapa lama:</span>
                <span className="font-semibold text-navy-900">{`${subjective.durationDays} hari`}</span>
              </div>
            )}
          </div>
        )}

        {subjective.consultationSummary && subjective.consultationSummary.trim().length > 0 && (
          <div>
            <div className="text-[11px] font-bold text-sky-600 uppercase tracking-wider mb-0.5">
              Ringkasan Anamnesis
            </div>
            <p className="text-xs sm:text-sm text-text-body leading-relaxed">
              {subjective.consultationSummary.trim()}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}
