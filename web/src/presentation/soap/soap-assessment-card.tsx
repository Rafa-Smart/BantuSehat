import type { SoapAssessment } from '@/domain/entities/soap';

export interface SoapAssessmentCardProps {
  assessment: SoapAssessment;
}

export function SoapAssessmentCard({ assessment }: SoapAssessmentCardProps) {
  const hasDiagnoses = assessment.primaryDiagnoses.length > 0;
  const hasImpression = assessment.clinicalImpression.trim().length > 0;
  const hasIcd = assessment.icd10Codes.length > 0;
  const isEmpty = !hasDiagnoses && !hasImpression && !hasIcd;

  return (
    <article
      aria-label="Bagian SOAP: A - Asesmen"
      className="p-5 bg-surface-pure border border-sky-200 rounded-2xl shadow-xs"
    >
      <div className="flex items-center gap-3 pb-3 mb-4 border-b border-sky-100">
        <div
          className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 font-bold text-sm shrink-0"
          aria-hidden="true"
        >
          A
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded">
              A
            </span>
            <h2 className="text-base font-bold text-navy-900">Asesmen</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">Kesan klinis dan pengkodean diagnosis ICD-10</p>
        </div>
      </div>

      <div className="space-y-3">
        {hasDiagnoses && (
          <div>
            <div className="text-[11px] font-bold text-sky-600 uppercase tracking-wider mb-1">
              Diagnosis Primer
            </div>
            <ul className="space-y-1 text-sm font-semibold text-navy-900">
              {assessment.primaryDiagnoses.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span aria-hidden="true" className="text-emerald-600 select-none">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {hasImpression && (
          <div>
            <div className="text-[11px] font-bold text-text-muted uppercase tracking-wider mb-0.5">
              Kesan Klinis
            </div>
            <p className="text-xs sm:text-sm text-text-body leading-relaxed">
              {assessment.clinicalImpression.trim()}
            </p>
          </div>
        )}

        {hasIcd && (
          <div>
            <div className="text-[11px] font-bold text-text-muted uppercase tracking-wider mb-1.5">
              Klasifikasi Kode ICD-10
            </div>
            <div className="flex flex-wrap gap-2">
              {assessment.icd10Codes.map((code, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center px-2.5 py-1 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg font-mono"
                >
                  {`ICD-10: ${code}`}
                </span>
              ))}
            </div>
          </div>
        )}

        {isEmpty && (
          <p className="text-xs sm:text-sm text-text-muted italic">
            Belum ada asesmen yang tercatat.
          </p>
        )}
      </div>
    </article>
  );
}
