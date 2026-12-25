/// Sumber rujukan klinis dari teks prefill; null bila tidak ada prefill.
/// Port 1:1 dari `web/src/domain/chat/chat-prefill.ts` (urutan cek identik).
String? inferClinicalReferralSource(String? prefill) {
  if (prefill == null || prefill.isEmpty) return null;
  if (prefill.contains('Deteksi Dini')) return 'Rujukan Hasil Deteksi Dini';
  if (prefill.contains('Skrining') || prefill.contains('Kemenkes')) {
    return 'Rujukan Skrining Mandiri Kemenkes';
  }
  if (prefill.contains('LabScan') || prefill.contains('LOINC')) {
    return 'Rujukan Hasil LabScan';
  }
  if (prefill.contains('DermaScan')) return 'Rujukan Foto DermaScan (Kulit)';
  if (prefill.contains('WoundScan')) return 'Rujukan Foto WoundScan (Luka)';
  return 'Rujukan Data Klinis Terlampir';
}
