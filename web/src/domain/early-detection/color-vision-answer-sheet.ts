import type { ColorPlate, PlateKind } from '@/domain/services/color-plate-generator';
import { ANSWER_COLUMNS, answerText, buildAnswerSheet, verdict, type AnswerSheet } from './answer-sheet';

const KIND_LABEL: Record<PlateKind, string> = {
  control: 'Gambar kontrol',
  redGreen: 'Merah–hijau',
  protan: 'Protan (merah)',
  deutan: 'Deutan (hijau)',
  tritan: 'Tritan (biru–kuning)',
};

/** Satu baris per gambar: jenis, angka yang tersembunyi, jawaban pasien, dan benar/salahnya. */
export function buildColorVisionAnswerSheet(
  plates: readonly ColorPlate[],
  answers: readonly (number | null)[],
): AnswerSheet {
  const rows = plates.map((plate, index) => [
    `Gambar ${index + 1} · ${KIND_LABEL[plate.kind]}`,
    `Angka ${plate.digit}`,
    answerText(answers[index], 'Tidak terlihat'),
    verdict(answers[index] === plate.digit),
  ]);
  return buildAnswerSheet([{ title: 'Jawaban per gambar', columns: ANSWER_COLUMNS, rows }]);
}
