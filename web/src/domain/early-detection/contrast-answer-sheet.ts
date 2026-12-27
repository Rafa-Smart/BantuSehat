import { answerText, buildAnswerSheet, verdict, type AnswerSheet } from './answer-sheet';

export interface ContrastTrial {
  readonly eye: 'right' | 'left';
  /** Tingkat kontras (log CS) saat huruf ditampilkan. */
  readonly logCs: number;
  readonly letter: string;
  /** Huruf pilihan pasien; null bila memilih "tidak terbaca". */
  readonly chosen: string | null;
}

const COLUMNS = ['Butir', 'Huruf yang ditampilkan', 'Huruf yang benar', 'Jawaban pasien', 'Hasil'];

function eyeRows(trials: readonly ContrastTrial[], images: readonly string[]): string[][] {
  return trials.map((t, i) => [
    `Huruf ${i + 1} · log CS ${t.logCs.toFixed(2)}`,
    images[i] ?? '',
    `Huruf ${t.letter}`,
    answerText(t.chosen, 'Tidak terbaca'),
    verdict(t.chosen === t.letter),
  ]);
}

/** Tiap huruf yang ditampilkan pada kontras tertentu, jawaban pasien, dan benar/salahnya. */
/** [images] sejajar dengan [trials]. */
export function buildContrastAnswerSheet(trials: readonly ContrastTrial[], images: readonly string[] = []): AnswerSheet {
  const pick = (eye: 'right' | 'left') => trials.map((t, i) => ({ t, img: images[i] ?? '' })).filter((x) => x.t.eye === eye);
  return buildAnswerSheet([
    { title: 'Mata kanan', columns: COLUMNS, rows: eyeRows(pick('right').map((x) => x.t), pick('right').map((x) => x.img)) },
    { title: 'Mata kiri', columns: COLUMNS, rows: eyeRows(pick('left').map((x) => x.t), pick('left').map((x) => x.img)) },
  ]);
}
