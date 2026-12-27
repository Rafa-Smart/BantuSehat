import { parsePatientSummary } from '@/domain/scanner/patient-summary';
import type { SoapAnswerSection, SoapExamEntry, SoapQaItem } from '@/domain/entities/soap';

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Tanya-jawab wawancara dari API; baris tanpa pertanyaan dibuang. */
export function parseQa(raw: unknown): SoapQaItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      return { question: str(row.question), answer: str(row.answer) };
    })
    .filter((item) => item.question.length > 0);
}

function parseAnswerSheet(raw: unknown): SoapAnswerSection[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const sections = raw
    .map((item) => {
      const section = (item ?? {}) as Record<string, unknown>;
      const columns = Array.isArray(section.columns) ? section.columns.map(str) : [];
      const rows = (Array.isArray(section.rows) ? section.rows : [])
        .filter((r): r is unknown[] => Array.isArray(r))
        .map((r) => r.map(str));
      return { title: str(section.title), columns, rows };
    })
    .filter((s) => s.title && s.columns.length > 0 && s.rows.length > 0);
  return sections.length > 0 ? sections : undefined;
}

function answerSheetField(raw: unknown): { answerSheet: SoapAnswerSection[] } | Record<string, never> {
  const sheet = parseAnswerSheet(raw);
  return sheet ? { answerSheet: sheet } : {};
}

/** Hasil pemeriksaan terstruktur dari API; entri tanpa judul dibuang. */
export function parseExams(raw: unknown): SoapExamEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const lines = Array.isArray(row.lines) ? row.lines.map(str).filter(Boolean) : [];
      const metrics = (Array.isArray(row.metrics) ? row.metrics : [])
        .map((m) => {
          const metric = (m ?? {}) as Record<string, unknown>;
          return { label: str(metric.label), value: str(metric.value) };
        })
        .filter((m) => m.label.length > 0);
      return {
        title: str(row.title),
        sourceType: str(row.source_type) || undefined,
        capturedAt: str(row.captured_at) || undefined,
        status: str(row.status) || undefined,
        lines,
        metrics,
        ...answerSheetField(row.answer_sheet),
        plain: parsePatientSummary(row.plain),
        imageUrl: str(row.image_url) || undefined,
      };
    })
    .filter((entry) => entry.title.length > 0);
}
