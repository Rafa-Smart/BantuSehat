import type { VisualAcuityTrialRecord } from '@/domain/services/visual-acuity-staircase';
import { buildAnswerSheet, directionText, verdict, type AnswerSheet } from './answer-sheet';

const COLUMNS = ['Butir', 'Simbol yang ditampilkan', 'Arah bukaan benar', 'Jawaban pasien', 'Hasil'];

function eyeRows(trials: readonly VisualAcuityTrialRecord[], images: readonly string[]): string[][] {
  return trials.map((t, i) => [
    `Percobaan ${i + 1} · logMAR ${t.logMar.toFixed(1)}`,
    images[i] ?? '',
    `Arah bukaan ${directionText(t.expectedDirection)}`,
    directionText(t.responseDirection),
    verdict(t.correct),
  ]);
}

/** Satu tabel per mata: ukuran simbol (logMAR), arah yang benar, jawaban pasien, benar/salah. */
export function buildVisualAcuityAnswerSheet(
  right: readonly VisualAcuityTrialRecord[],
  left: readonly VisualAcuityTrialRecord[],
  images: { readonly right: readonly string[]; readonly left: readonly string[] } = { right: [], left: [] },
): AnswerSheet {
  return buildAnswerSheet([
    { title: 'Mata kanan', columns: COLUMNS, rows: eyeRows(right, images.right) },
    { title: 'Mata kiri', columns: COLUMNS, rows: eyeRows(left, images.left) },
  ]);
}
