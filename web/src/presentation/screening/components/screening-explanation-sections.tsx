'use client';

import { PatientSummaryCard } from '../../scanner/patient-summary-card';
import type { ScreeningAnswerReview } from '@/domain/screening/screening-explanation';
import type { ScreeningExplanationState } from '../use-screening-explanation';

function AnswerReviewCard({ item, index }: { item: ScreeningAnswerReview; index: number }) {
  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-navy-800 text-xs font-bold text-white">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <h4 className="text-sm sm:text-base font-bold leading-snug text-navy-900">{item.question}</h4>
          <p className="text-sm sm:text-base leading-relaxed text-text-body">
            <span className="font-semibold text-navy-800">Jawaban Anda: </span>
            {item.answer}
          </p>
          <p
            className={`rounded-xl px-3 py-2 text-sm leading-relaxed ${
              item.raisesRisk ? 'bg-amber-50 text-amber-950' : 'bg-slate-50 text-slate-700'
            }`}
          >
            <span className="font-semibold">{item.raisesRisk ? 'Ikut menaikkan risiko. ' : 'Tidak menambah risiko. '}</span>
            {item.note}
          </p>
        </div>
      </div>
    </li>
  );
}

export function ScreeningExplanationBlock({ state }: { state: ScreeningExplanationState }) {
  if (state.loading) {
    return (
      <div role="status" className="rounded-3xl border border-slate-200 bg-white/80 p-5 text-sm text-text-muted">
        Menyusun penjelasan hasil wawancara Anda...
      </div>
    );
  }
  const { data } = state;
  if (!data) return null;
  return (
    <div className="space-y-5">
      {data.summary && <PatientSummaryCard summary={data.summary} />}
      {data.review.length > 0 && (
        <section aria-label="Tinjauan jawaban Anda" className="space-y-3">
          <h3 className="font-heading text-base sm:text-lg font-extrabold text-navy-900">
            Pertanyaan, jawaban Anda, dan analisanya ({data.review.length})
          </h3>
          <ul className="space-y-3">
            {data.review.map((item, idx) => (
              <AnswerReviewCard key={idx} item={item} index={idx} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
