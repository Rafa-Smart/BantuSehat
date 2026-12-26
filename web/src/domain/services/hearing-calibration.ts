// Koreksi kepekaan telinga per frekuensi untuk tes nada.
// Telinga manusia tidak sama pekanya di semua nada: nada rendah (250 Hz) dan tinggi (6000-8000 Hz)
// butuh suara lebih keras agar terdengar. Selisihnya mengikuti nilai acuan standar audiometri
// ISO 389-1 (earphone di telinga), dihitung terhadap 1000 Hz. Tanpa koreksi ini, hasil di nada
// rendah/tinggi tampak "lebih buruk" padahal telinganya normal.

export const HEARING_REFERENCE_OFFSET_DB: Readonly<Record<number, number>> = {
  250: 18.5,
  500: 4.5,
  1000: 0,
  2000: 2,
  4000: 2.5,
  6000: 8.5,
  8000: 6,
};

const BASE_AMPLITUDE = 0.25;
const MAX_AMPLITUDE = 0.9;
const MIN_AMPLITUDE = 0.0005;

/** Amplitudo nada untuk tingkat relatif tertentu setelah koreksi kepekaan per frekuensi. */
export function hearingToneAmplitude(frequencyHz: number, relativeDb: number): number {
  const offset = HEARING_REFERENCE_OFFSET_DB[frequencyHz] ?? 0;
  const amplitude = BASE_AMPLITUDE * 10 ** ((relativeDb + offset) / 20);
  return Math.max(MIN_AMPLITUDE, Math.min(MAX_AMPLITUDE, amplitude));
}
