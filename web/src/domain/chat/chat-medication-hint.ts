const MEDICATION_KEYWORDS = ['obat', 'tablet', 'parasetamol', 'diminum', 'kapsul', 'sirup', 'dosis'];

/** Teks jawaban menyinggung anjuran obat (untuk tombol 1-ketuk pengingat). `lowerText` sudah huruf kecil. */
export function mentionsMedication(lowerText: string): boolean {
  return MEDICATION_KEYWORDS.some((keyword) => lowerText.includes(keyword));
}

/** Perkiraan judul obat dari teks jawaban. `lowerText` sudah huruf kecil. */
export function extractMedicationTitle(lowerText: string): string {
  if (lowerText.includes('parasetamol')) return 'Parasetamol 500mg';
  if (lowerText.includes('amoksisilin')) return 'Amoksisilin 500mg';
  if (lowerText.includes('antasida')) return 'Antasida Tablet Kunyah';
  return 'Obat / Terapi Lanjutan';
}
