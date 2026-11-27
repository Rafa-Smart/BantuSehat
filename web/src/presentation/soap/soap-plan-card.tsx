import { UiGlyph } from '../components/ui-glyph';
import type { SoapPlan } from '@/domain/entities/soap';

export interface SoapPlanCardProps {
  plan: SoapPlan;
}

export function SoapPlanCard({ plan }: SoapPlanCardProps) {
  const hasReferral = plan.referralRecommendation.trim().length > 0;
  const hasFacility = plan.nearestReferralFacility != null && plan.nearestReferralFacility.trim().length > 0;
  const hasFirstAid = plan.firstAidAction.trim().length > 0;
  const hasMeds = plan.suggestedMedications.length > 0;
  const isEmpty = !hasReferral && !hasFacility && !hasFirstAid && !hasMeds;

  return (
    <article
      aria-label="Bagian SOAP: P - Rencana"
      className="p-5 bg-surface-pure border border-sky-200 rounded-2xl shadow-xs"
    >
      <div className="flex items-center gap-3 pb-3 mb-4 border-b border-sky-100">
        <div
          className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 font-bold text-sm shrink-0"
          aria-hidden="true"
        >
          P
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 text-[10px] font-extrabold text-sky-600 bg-sky-50 border border-sky-200 rounded">
              P
            </span>
            <h2 className="text-base font-bold text-navy-900">Rencana</h2>
          </div>
          <p className="text-xs text-text-muted mt-0.5">Tindakan medis, resep simtomatik, dan rujukan</p>
        </div>
      </div>

      <div className="space-y-4">
        {hasReferral && (
          <div>
            <div className="text-[11px] font-bold text-sky-600 uppercase tracking-wider mb-0.5">
              Rekomendasi Rujukan
            </div>
            <p className="text-sm font-semibold text-navy-900 leading-relaxed">
              {plan.referralRecommendation.trim()}
            </p>
          </div>
        )}

        {hasFacility && (
          <div className="flex items-center gap-2 p-3 bg-sky-50/80 rounded-xl border border-sky-100">
            <UiGlyph name="health" size={16} className="text-sky-600" />
            <div>
              <div className="text-[11px] font-medium text-text-muted">Fasilitas Rujukan Terdekat:</div>
              <div className="text-xs sm:text-sm font-bold text-sky-700">
                {plan.nearestReferralFacility?.trim()}
              </div>
            </div>
          </div>
        )}

        {hasFirstAid && (
          <div>
            <div className="text-[11px] font-bold text-text-muted uppercase tracking-wider mb-1">
              Tindakan Pertolongan Pertama / Perawatan Mandiri
            </div>
            <div className="text-xs sm:text-sm text-text-body whitespace-pre-line leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
              {plan.firstAidAction.trim()}
            </div>
          </div>
        )}

        {hasMeds && (
          <div>
            <div className="text-[11px] font-bold text-text-muted uppercase tracking-wider mb-1.5">
              Panduan Obat Terverifikasi BPOM
            </div>
            <ul className="space-y-1.5 text-xs sm:text-sm text-text-body">
              {plan.suggestedMedications.map((med, idx) => (
                <li key={idx} className="flex items-start gap-2 p-2 bg-slate-50/70 rounded-lg border border-slate-100">
                  <UiGlyph name="medicine" size={16} className="shrink-0 text-sky-600" />
                  <span className="font-medium text-navy-900">{med}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {isEmpty && (
          <p className="text-xs sm:text-sm text-text-muted italic">
            Belum ada rencana tindak lanjut yang tercatat.
          </p>
        )}
      </div>
    </article>
  );
}
