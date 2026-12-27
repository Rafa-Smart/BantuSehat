import { answerText, buildAnswerSheet, verdict, type AnswerSheet } from './answer-sheet';

export interface JaegerTrial {
  readonly eye: 'right' | 'left';
  /** Ukuran teks Jaeger (J) yang ditampilkan. */
  readonly level: number;
  /** Kata kunci yang seharusnya dipilih. */
  readonly keyword: string;
  /** Pilihan pasien; null bila memilih "teks terlalu kecil". */
  readonly chosen: string | null;
}

const COLUMNS = ['Butir', 'Teks yang ditampilkan', 'Kata kunci yang benar', 'Jawaban pasien', 'Hasil'];

function eyeRows(trials: readonly JaegerTrial[], images: readonly string[]): string[][] {
  return trials.map((t, i) => [
    `Teks J${t.level}`,
    images[i] ?? '',
    `Kata kunci "${t.keyword}"`,
    answerText(t.chosen, 'Teks terlalu kecil / tidak terbaca'),
    verdict(t.chosen === t.keyword),
  ]);
}

/** Tiap ukuran teks yang dibaca, pilihan pasien, dan benar/salahnya, per mata. */
/** [images] sejajar dengan [trials]. */
export function buildJaegerAnswerSheet(trials: readonly JaegerTrial[], images: readonly string[] = []): AnswerSheet {
  const pick = (eye: 'right' | 'left') => trials.map((t, i) => ({ t, img: images[i] ?? '' })).filter((x) => x.t.eye === eye);
  return buildAnswerSheet([
    { title: 'Mata kanan', columns: COLUMNS, rows: eyeRows(pick('right').map((x) => x.t), pick('right').map((x) => x.img)) },
    { title: 'Mata kiri', columns: COLUMNS, rows: eyeRows(pick('left').map((x) => x.t), pick('left').map((x) => x.img)) },
  ]);
}
