/** Sumber rujukan klinis dari teks prefill (URL); null bila tidak ada prefill. */
export function inferClinicalReferralSource(prefill: string | null | undefined): string | null {
  if (!prefill) return null;
  if (prefill.includes('Deteksi Dini')) return 'Rujukan Hasil Deteksi Dini';
  if (prefill.includes('Skrining') || prefill.includes('Kemenkes')) return 'Rujukan Skrining Mandiri Kemenkes';
  if (prefill.includes('LabScan') || prefill.includes('LOINC')) return 'Rujukan Hasil LabScan';
  if (prefill.includes('DermaScan')) return 'Rujukan Foto DermaScan (Kulit)';
  if (prefill.includes('WoundScan')) return 'Rujukan Foto WoundScan (Luka)';
  return 'Rujukan Data Klinis Terlampir';
}
