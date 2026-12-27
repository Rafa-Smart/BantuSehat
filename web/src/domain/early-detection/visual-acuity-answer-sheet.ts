import type { VisualAcuityTrialRecord } from '@/domain/services/visual-acuity-staircase';
import { ANSWER_COLUMNS, buildAnswerSheet, directionText, verdict, type AnswerSheet } from './answer-sheet';

function eyeRows(trials: readonly VisualAcuityTrialRecord[]): string[][] {
  return trials.map((t, i) => [
    `Percobaan ${i + 1} · logMAR ${t.logMar.toFixed(1)}`,
    `Arah bukaan ${directionText(t.expectedDirection)}`,
    directionText(t.responseDirection),
    verdict(t.correct),
  ]);
}

/** Satu tabel per mata: ukuran simbol (logMAR), arah yang benar, jawaban pasien, benar/salah. */
export function buildVisualAcuityAnswerSheet(
  right: readonly VisualAcuityTrialRecord[],
  left: readonly VisualAcuityTrialRecord[],
): AnswerSheet {
  return buildAnswerSheet([
    { title: 'Mata kanan', columns: ANSWER_COLUMNS, rows: eyeRows(right) },
    { title: 'Mata kiri', columns: ANSWER_COLUMNS, rows: eyeRows(left) },
  ]);
}
