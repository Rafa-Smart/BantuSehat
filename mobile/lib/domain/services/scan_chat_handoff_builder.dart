import '../entities/lab_entity.dart';
import '../entities/scan_chat_handoff.dart';
import '../entities/skin_entity.dart';
import '../entities/wound_entity.dart';
import 'js_number_format.dart';

/// Port 1:1 dari `web/src/data/scanner/scan-chat-handoff.ts`.
/// Teks prompt harus identik huruf per huruf dengan web.
abstract final class ScanChatHandoffBuilder {
  static String _yesNo(bool value) => value ? 'ya' : 'tidak';

  static ScanChatHandoff skin(SkinScanResultEntity result) {
    final findings = [
      if (result.abcde.asymmetry) 'asimetri',
      if (result.abcde.borderIrregularity) 'tepi tidak beraturan',
      if (result.abcde.colorVariegation) 'variasi warna',
      if (result.abcde.evolving == true) 'dilaporkan berubah',
    ].join(', ');
    final visualFindings = findings.isEmpty
        ? 'tidak ada temuan ABCDE positif yang tercatat'
        : findings;
    return ScanChatHandoff(
      referralSource: 'Rujukan Foto DermaScan (Kulit)',
      prompt: [
        'Saya ingin mendiskusikan hasil DermaScan berikut. Tolong jelaskan artinya, keterbatasannya, tanda bahaya, dan langkah aman berikutnya tanpa menganggap hasil ini sebagai diagnosis.',
        'Hasil skrining visual: ${result.label}',
        'Kategori risiko aplikasi: ${result.riskCategory}',
        'Deskripsi yang tampak pada foto: ${result.visualDescription}',
        'Temuan visual tercatat: $visualFindings',
        'Rekomendasi hasil: ${result.recommendation}',
        'ID pemeriksaan: ${result.recordId}',
      ].join('\n'),
    );
  }

  static ScanChatHandoff wound(WoundScanResultEntity result) {
    return ScanChatHandoff(
      referralSource: 'Rujukan Foto WoundScan (Luka)',
      prompt: [
        'Saya ingin mendiskusikan hasil WoundScan berikut. Tolong jelaskan pertolongan pertama, tanda bahaya, dan kapan saya perlu diperiksa langsung. Jangan anggap hasil foto ini sebagai diagnosis.',
        'Pola luka: ${result.label}',
        'Tingkat triase aplikasi: ${result.emergencyLevel}',
        'Tanda yang dapat sesuai infeksi: ${_yesNo(result.isInfected)}',
        'Perlu penilaian riwayat tetanus: ${_yesNo(result.tetanusRisk)}',
        'Rekomendasi hasil: ${result.recommendation}',
        'ID pemeriksaan: ${result.recordId}',
      ].join('\n'),
    );
  }

  static ScanChatHandoff lab(LabScanResultEntity result) {
    final abnormal = result.biomarkers
        .where((item) => item.status != BiomarkerStatus.normal)
        .map(
          (item) =>
              '${item.testName}: ${formatJsNumber(item.value)} ${item.unit} (${item.status.name})',
        )
        .toList();
    final recordId = result.recordId;
    return ScanChatHandoff(
      referralSource: 'Rujukan Hasil LabScan',
      prompt: [
        'Saya ingin mendiskusikan hasil LabScan berikut. Tolong jelaskan maknanya, keterbatasan pembacaan dokumen, dan langkah aman berikutnya.',
        'Ringkasan: ${result.summary}',
        abnormal.isNotEmpty
            ? 'Nilai yang ditandai:\n- ${abnormal.join('\n- ')}'
            : 'Tidak ada nilai di luar rentang yang ditandai aplikasi.',
        if (recordId != null && recordId.isNotEmpty)
          'ID pemeriksaan: $recordId',
      ].join('\n'),
    );
  }

  static ScanChatHandoff earlyDetection({
    required String instrumentLabel,
    required String summary,
    String? status,
    String? reliability,
    String? measurementId,
  }) {
    return ScanChatHandoff(
      referralSource: 'Rujukan Deteksi Dini · $instrumentLabel',
      prompt: [
        'Saya ingin mendiskusikan hasil Deteksi Dini ($instrumentLabel) berikut. Tolong jelaskan maknanya, keterbatasan skrining layar/sensor ini, tanda bahaya, dan langkah tindak lanjut aman tanpa menganggapnya sebagai diagnosis pasti.',
        'Ringkasan hasil: $summary',
        if (status != null && status.isNotEmpty) 'Status indikatif: $status',
        if (reliability != null && reliability.isNotEmpty)
          'Konsistensi sesi: $reliability',
        if (measurementId != null && measurementId.isNotEmpty)
          'ID pengukuran: $measurementId',
      ].join('\n'),
    );
  }
}
