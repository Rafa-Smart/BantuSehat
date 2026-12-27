import type { SoapExamEntry } from '@/domain/entities/soap';
import { cellText } from '@/domain/early-detection/answer-image';
import { isReplaySection } from '@/domain/early-detection/replay-sheet';

/** Teks polos hasil pemeriksaan terstruktur, termasuk lembar jawaban penuh, untuk salin dan dokter. */
export function formatSoapExamLines(entries: readonly SoapExamEntry[] | undefined): string[] {
  if (!entries || entries.length === 0) return [];
  return entries.flatMap((entry) => [
    `- ${entry.title}`,
    ...entry.lines.map((line) => `    ${line}`),
    ...entry.metrics.map((m) => `    ${m.label}: ${m.value}`),
    ...(entry.answerSheet ?? []).filter((section) => !isReplaySection(section)).flatMap((section) => [
      `    ${section.title}:`,
      `      ${section.columns.join(' | ')}`,
      ...section.rows.map((row) => `      ${row.map(cellText).join(' | ')}`),
    ]),
  ]);
}
