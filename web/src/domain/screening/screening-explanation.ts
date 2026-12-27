import { parsePatientSummary, type PatientScanSummary } from '@/domain/scanner/patient-summary';

/** Satu jawaban pasien beserta penjelasannya: pertanyaan, jawaban, pengaruh pada hasil, dan alasan ditanyakan. */
export interface ScreeningAnswerReview {
  question: string;
  answer: string;
  raisesRisk: boolean;
  note: string;
}

export interface ScreeningExplanation {
  summary: PatientScanSummary | undefined;
  review: ScreeningAnswerReview[];
}

export function parseScreeningExplanation(raw: unknown): ScreeningExplanation {
  const row = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(row.answer_review) ? row.answer_review : [];
  const review = list.flatMap((item): ScreeningAnswerReview[] => {
    if (typeof item !== 'object' || item === null) return [];
    const r = item as Record<string, unknown>;
    if (typeof r.question !== 'string' || typeof r.answer !== 'string') return [];
    return [{
      question: r.question,
      answer: r.answer,
      raisesRisk: r.effect === 'naik',
      note: typeof r.note === 'string' ? r.note : '',
    }];
  });
  return { summary: parsePatientSummary(row.patient_summary), review };
}
