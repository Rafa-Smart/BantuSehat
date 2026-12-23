/// Ringkasan temuan DermaScan & WoundScan dalam SOAP; port 1:1
/// `web/src/domain/soap/soap-findings.ts` (kontrak `soap_findings`).
/// Kolom opsional yang kosong ditampilkan sebagai "belum tercatat", bukan galat.
library;

String _text(Object? value) => value is String ? value.trim() : '';

List<String> summarizeSkinFindings(Object? value) {
  if (value == null) return const [];
  if (value is! Map) {
    throw const FormatException('Temuan DermaScan dalam SOAP tidak valid.');
  }
  final predictedClass = _text(value['predicted_class']);
  final riskLevel = _text(value['risk_level']);
  final confidence = value['confidence'];
  final abcde = _text(value['abcde_score']);
  if (predictedClass.isEmpty ||
      riskLevel.isEmpty ||
      confidence is! num ||
      !confidence.isFinite ||
      confidence < 0 ||
      confidence > 1) {
    throw const FormatException('Temuan DermaScan dalam SOAP tidak lengkap.');
  }
  return [
    'Perkiraan visual model: $predictedClass',
    'Tingkat risiko skrining: $riskLevel',
    'Temuan ABCDE: ${abcde.isNotEmpty ? abcde : 'Belum tercatat'}',
  ];
}

List<String> summarizeWoundFindings(Object? value) {
  if (value == null) return const [];
  if (value is! Map) {
    throw const FormatException('Temuan WoundScan dalam SOAP tidak valid.');
  }
  final woundType = _text(value['wound_type']);
  final phase = _text(value['healing_phase']);
  final estimatedDays = _text(value['estimated_days']);
  final infection = value['infection_signs'];
  final tetanus = value['tetanus_risk'];
  if (woundType.isEmpty ||
      (infection != null && infection is! bool) ||
      (tetanus != null && tetanus is! bool)) {
    throw const FormatException('Temuan WoundScan dalam SOAP tidak lengkap.');
  }
  return [
    'Perkiraan pola luka: $woundType',
    'Fase penyembuhan: ${phase.isNotEmpty ? phase : 'Belum dapat dinilai dari satu foto'}',
    'Lama pemulihan: ${estimatedDays.isNotEmpty ? estimatedDays : 'Belum diketahui'}',
    switch (infection) {
      true => 'Model melihat tanda visual yang dapat sesuai infeksi; bukan diagnosis.',
      false => 'Tanda infeksi tidak tampak pada foto; infeksi tidak dapat disingkirkan.',
      _ => 'Status tanda infeksi belum tercatat.',
    },
    switch (tetanus) {
      true => 'Pencegahan tetanus perlu dinilai tenaga kesehatan berdasarkan luka dan riwayat imunisasi.',
      false => 'Penilaian tetanus tidak dapat dipastikan dari foto.',
      _ => 'Penilaian tetanus belum tercatat.',
    },
  ];
}
