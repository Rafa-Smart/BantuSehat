import { ANSWER_COLUMNS, answerText, buildAnswerSheet, verdict, type AnswerSheet } from './answer-sheet';

export interface ContrastTrial {
  readonly eye: 'right' | 'left';
  /** Tingkat kontras (log CS) saat huruf ditampilkan. */
  readonly logCs: number;
  readonly letter: string;
  /** Huruf pilihan pasien; null bila memilih "tidak terbaca". */
  readonly chosen: string | null;
}

function eyeRows(trials: readonly ContrastTrial[]): string[][] {
  return trials.map((t, i) => [
    `Huruf ${i + 1} · log CS ${t.logCs.toFixed(2)}`,
    `Huruf ${t.letter}`,
    answerText(t.chosen, 'Tidak terbaca'),
    verdict(t.chosen === t.letter),
  ]);
}

/** Tiap huruf yang ditampilkan pada kontras tertentu, jawaban pasien, dan benar/salahnya. */
export function buildContrastAnswerSheet(trials: readonly ContrastTrial[]): AnswerSheet {
  return buildAnswerSheet([
    { title: 'Mata kanan', columns: ANSWER_COLUMNS, rows: eyeRows(trials.filter((t) => t.eye === 'right')) },
    { title: 'Mata kiri', columns: ANSWER_COLUMNS, rows: eyeRows(trials.filter((t) => t.eye === 'left')) },
  ]);
}
