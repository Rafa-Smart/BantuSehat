import { OBSERVATION_COLUMNS, buildAnswerSheet, yesNo, type AnswerSheet } from './answer-sheet';

const MARK_LABEL: Record<string, string> = { wavy: 'Garis bergelombang', scotoma: 'Bagian hilang', blur: 'Buram / mengecil' };

function eyeRows(marks: Readonly<Record<string, string>>, image: string): string[][] {
  const cells = Object.entries(marks);
  const picture = image ? [['Kisi yang ditandai pasien', image]] : [];
  if (cells.length === 0) return [...picture, ['Area yang ditandai', 'Tidak ada: semua garis tampak lurus']];
  return [...picture, ...cells.map(([cell, type]) => [`Kotak ${cell}`, MARK_LABEL[type] ?? type])];
}

/** Tiap kotak yang ditandai pasien beserta jenis gangguannya, per mata. */
export function buildAmslerAnswerSheet(
  rightMarks: Readonly<Record<string, string>>,
  leftMarks: Readonly<Record<string, string>>,
  usesLens: boolean,
  images: { readonly right: string; readonly left: string } = { right: '', left: '' },
): AnswerSheet {
  return buildAnswerSheet([
    { title: 'Kondisi tes', columns: OBSERVATION_COLUMNS, rows: [['Memakai kacamata/lensa kontak?', yesNo(usesLens)]] },
    { title: 'Mata kanan', columns: OBSERVATION_COLUMNS, rows: eyeRows(rightMarks, images.right) },
    { title: 'Mata kiri', columns: OBSERVATION_COLUMNS, rows: eyeRows(leftMarks, images.left) },
  ]);
}
