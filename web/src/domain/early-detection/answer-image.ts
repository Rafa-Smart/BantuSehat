/** Sel lembar jawaban yang berisi gambar kecil (data URI); sama dengan aturan backend dan Flutter. */
export const IMAGE_PLACEHOLDER = '[gambar]';

export function isAnswerImage(cell: string): boolean {
  return /^data:image\/(png|jpeg);base64,/.test(cell);
}

/** Teks untuk salin/ekspor polos: gambar tidak ikut, diganti penanda. */
export function cellText(cell: string): string {
  return isAnswerImage(cell) ? IMAGE_PLACEHOLDER : cell;
}
