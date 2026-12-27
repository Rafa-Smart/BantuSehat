import { CSRF_HEADER } from '@/core/security/csrf';
import { parseSoapPreviewResponse } from '@/domain/soap/soap-preview-parser';
import type { SoapRecord } from '@/domain/entities/soap';

const base = '/api/healty/soap/records';

/** Perubahan opsional per bagian; yang tidak dikirim tidak diubah. */
export interface SoapSectionEdits {
  chiefComplaint?: string;
  historyOfPresentIllness?: string;
  qa?: { question: string; answer: string }[];
  objectiveNotes?: string;
  objectiveStructured?: {
    title: string;
    sourceType?: string;
    capturedAt?: string;
    status?: string;
    lines: string[];
    metrics: { label: string; value: string }[];
    answerSheet?: { title: string; columns: string[]; rows: string[][] }[];
  }[];
  clinicalSummary?: string;
  planLines?: string[];
  doctorInstructions?: string;
}

async function request(url: string, method: string, body?: unknown): Promise<SoapRecord> {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const json = (await response.json().catch(() => ({}))) as { detail?: unknown };
    throw new Error(typeof json.detail === 'string' && json.detail.trim() ? json.detail : 'Catatan belum berhasil diperbarui. Coba lagi.');
  }
  return parseSoapPreviewResponse(await response.json());
}

/** Menyimpan perubahan isi catatan; server menaikkan versi dan menghitung ulang segel integritas. */
export function editSoapSections(recordId: string, edits: SoapSectionEdits): Promise<SoapRecord> {
  const body = {
    chief_complaint: edits.chiefComplaint,
    history_of_present_illness: edits.historyOfPresentIllness,
    qa: edits.qa,
    objective_notes: edits.objectiveNotes,
    objective_structured: edits.objectiveStructured?.map((e) => ({
      title: e.title, source_type: e.sourceType, captured_at: e.capturedAt, status: e.status, lines: e.lines, metrics: e.metrics, ...(e.answerSheet ? { answer_sheet: e.answerSheet } : {}),
    })),
    clinical_summary: edits.clinicalSummary,
    plan_lines: edits.planLines,
    doctor_instructions: edits.doctorInstructions,
  };
  return request(`${base}/${encodeURIComponent(recordId)}/sections`, 'PATCH', body);
}

/** Menyusun ulang kesimpulan (A) dari isi catatan terbaru. */
export function regenerateSoapAssessment(recordId: string): Promise<SoapRecord> {
  return request(`${base}/${encodeURIComponent(recordId)}/regenerate-assessment`, 'POST');
}
