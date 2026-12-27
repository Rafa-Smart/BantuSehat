import { OBSERVATION_COLUMNS, buildAnswerSheet, yesNo, type AnswerSheet } from './answer-sheet';

export interface AstigmatismEyeAnswer {
  readonly uniform: boolean;
  /** Jam pada piringan yang tampak lebih gelap. */
  readonly axes: readonly number[];
  /** Garis tegak lurus (+90°) dicek dan cocok. */
  readonly orthoConfirmed: boolean;
}

function eyeRows(eye: AstigmatismEyeAnswer, image: string): string[][] {
  const rows = [
    ...(image ? [['Piringan yang dilihat (garis merah = dipilih pasien)', image]] : []),
    ['Semua garis tampak sama tegas?', yesNo(eye.uniform)]];
  if (!eye.uniform) {
    rows.push(['Garis yang tampak lebih tegas', `Jam ${eye.axes.join(', ') || '-'}`]);
    rows.push(['Cek garis tegak lurus (+90°) cocok?', yesNo(eye.orthoConfirmed)]);
  }
  return rows;
}

export function buildAstigmatismAnswerSheet(right: AstigmatismEyeAnswer, left: AstigmatismEyeAnswer, usesLens: boolean, images: { readonly right: string; readonly left: string } = { right: '', left: '' }): AnswerSheet {
  return buildAnswerSheet([
    { title: 'Kondisi tes', columns: OBSERVATION_COLUMNS, rows: [['Memakai kacamata/lensa kontak?', yesNo(usesLens)]] },
    { title: 'Mata kanan', columns: OBSERVATION_COLUMNS, rows: eyeRows(right, images.right) },
    { title: 'Mata kiri', columns: OBSERVATION_COLUMNS, rows: eyeRows(left, images.left) },
  ]);
}
