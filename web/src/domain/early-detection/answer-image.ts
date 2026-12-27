import { parseToneCell, toneLabel } from './answer-tone';

/** Sel lembar jawaban yang berisi gambar kecil (data URI); sama dengan aturan backend dan Flutter. */
export const IMAGE_PLACEHOLDER = '[gambar]';

export function isAnswerImage(cell: string): boolean {
  return /^data:image\/(png|jpeg);base64,/.test(cell);
}

/** Teks untuk salin/ekspor polos: gambar tidak ikut, diganti penanda. */
export function cellText(cell: string): string {
  if (isAnswerImage(cell)) return IMAGE_PLACEHOLDER;
  const tone = parseToneCell(cell);
  return tone ? `Nada ${toneLabel(tone)}` : cell;
}
