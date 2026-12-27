import type { ColorPlate, PlateKind } from '@/domain/services/color-plate-generator';
import { answerText, buildAnswerSheet, verdict, type AnswerSheet } from './answer-sheet';

const KIND_LABEL: Record<PlateKind, string> = {
  control: 'Gambar kontrol',
  redGreen: 'Merah–hijau',
  protan: 'Protan (merah)',
  deutan: 'Deutan (hijau)',
  tritan: 'Tritan (biru–kuning)',
};

/** Satu baris per gambar: gambar kartu itu sendiri, angka tersembunyi, jawaban pasien, dan benar/salahnya. */
export function buildColorVisionAnswerSheet(
  plates: readonly ColorPlate[],
  answers: readonly (number | null)[],
  images: readonly string[] = [],
): AnswerSheet {
  const rows = plates.map((plate, index) => [
    `Gambar ${index + 1} · ${KIND_LABEL[plate.kind]}`,
    images[index] ?? '',
    `Angka ${plate.digit}`,
    answerText(answers[index], 'Tidak terlihat'),
    verdict(answers[index] === plate.digit),
  ]);
  return buildAnswerSheet([{ title: 'Jawaban per gambar', columns: ['Butir', 'Gambar yang dilihat', 'Angka tersembunyi', 'Jawaban pasien', 'Hasil'], rows }]);
}
