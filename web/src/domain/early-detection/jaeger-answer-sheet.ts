import { ANSWER_COLUMNS, answerText, buildAnswerSheet, verdict, type AnswerSheet } from './answer-sheet';

export interface JaegerTrial {
  readonly eye: 'right' | 'left';
  /** Ukuran teks Jaeger (J) yang ditampilkan. */
  readonly level: number;
  /** Kata kunci yang seharusnya dipilih. */
  readonly keyword: string;
  /** Pilihan pasien; null bila memilih "teks terlalu kecil". */
  readonly chosen: string | null;
}

function eyeRows(trials: readonly JaegerTrial[]): string[][] {
  return trials.map((t) => [
    `Teks J${t.level}`,
    `Kata kunci "${t.keyword}"`,
    answerText(t.chosen, 'Teks terlalu kecil / tidak terbaca'),
    verdict(t.chosen === t.keyword),
  ]);
}

/** Tiap ukuran teks yang dibaca, pilihan pasien, dan benar/salahnya, per mata. */
export function buildJaegerAnswerSheet(trials: readonly JaegerTrial[]): AnswerSheet {
  return buildAnswerSheet([
    { title: 'Mata kanan', columns: ANSWER_COLUMNS, rows: eyeRows(trials.filter((t) => t.eye === 'right')) },
    { title: 'Mata kiri', columns: ANSWER_COLUMNS, rows: eyeRows(trials.filter((t) => t.eye === 'left')) },
  ]);
}
