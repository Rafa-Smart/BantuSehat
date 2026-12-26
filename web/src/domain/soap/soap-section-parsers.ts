import type { SoapExamEntry, SoapQaItem } from '@/domain/entities/soap';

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
      };
    })
    .filter((entry) => entry.title.length > 0);
}
