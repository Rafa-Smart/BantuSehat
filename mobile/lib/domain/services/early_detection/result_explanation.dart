import '../../entities/scan_explanation_entity.dart';
import '../indicative_status.dart';

/// Tingkat keandalan jawaban (sama dengan `ExplanationReliability` di web).
enum ExplanationReliability { high, medium, low }

const _statusMeaning = {
  IndicativeStatus.normal: 'Hasil tes ini baik. Tidak ada tanda yang perlu dikhawatirkan saat ini. Ingat, ini hanya gambaran saat Anda mengerjakan tes, bukan jaminan sehat.',
  IndicativeStatus.monitor: 'Hasil Anda ada di batas. Belum tentu ada masalah, tetapi sebaiknya tes diulang beberapa hari lagi untuk memastikan.',
  IndicativeStatus.consult: 'Hasil Anda di luar batas yang biasa. Sebaiknya diperiksakan langsung ke tenaga kesehatan. Ini belum berarti Anda sakit, hanya dokter yang bisa memastikan.',
};

const _reliabilityReason = {
  ExplanationReliability.high:
      'Jawaban Anda konsisten, jadi hasilnya cukup bisa dipercaya.',
  ExplanationReliability.medium: 'Ada jawaban Anda yang kurang konsisten, jadi hasilnya bisa berubah kalau tes diulang. Penyebab yang sering: cahaya, jarak, volume, atau kurang fokus.',
  ExplanationReliability.low: 'Banyak jawaban Anda yang tidak konsisten, jadi hasilnya kurang bisa dipercaya. Ulangi tes dengan persiapan yang benar (cahaya, jarak, ruangan tenang) sebelum menyimpulkan apa pun.',
};

const _nextSteps = {
  IndicativeStatus.normal: [
    'Tidak perlu melakukan apa-apa. Ulangi tes tiap 6–12 bulan, atau lebih cepat bila ada keluhan.',
    'Simpan hasil ini sebagai pembanding bila nanti ada perubahan.',
  ],
  IndicativeStatus.monitor: [
    'Ulangi tes dalam beberapa hari dengan kondisi yang sama (waktu, cahaya, jarak).',
    'Bila hasilnya tetap sama atau muncul keluhan, periksakan ke tenaga kesehatan.',
  ],
  IndicativeStatus.consult: [
    'Periksakan diri ke Puskesmas, dokter, atau klinik yang sesuai dalam waktu dekat.',
    'Bawa ringkasan hasil ini, dan tanyakan ke Chat AI bila ada yang ingin Anda pahami dulu.',
  ],
};

ScanExplanationItemEntity _item(String text, String source) =>
    ScanExplanationItemEntity(text: text, source: source);

/// Penjelasan hasil tes Deteksi Dini berbasis aturan (tanpa mengarang angka);
/// bentuknya sama dengan penjelasan Pindai dan `buildScreeningExplanation` di web.
ScanExplanationEntity buildScreeningExplanation({
  required String title,
  required IndicativeStatus status,
  required ExplanationReliability reliability,
  required List<({String label, String value, String? sublabel})> metrics,
  String? purpose,
}) {
  final values = metrics
      .map(
        (m) =>
            '${m.label}: ${m.value}${m.sublabel != null ? ' (${m.sublabel})' : ''}',
      )
      .join('; ');
  final why = [
    if (purpose != null) _item('Tes ini bertujuan: $purpose', 'aturan'),
    _item(_statusMeaning[status]!, 'aturan'),
    _item(_reliabilityReason[reliability]!, 'aturan'),
  ];
  return ScanExplanationEntity(
    notice: 'Penjelasan ini disusun otomatis dari aturan penilaian tes, bukan diagnosis dokter. Tanyakan ke Chat AI atau dokter untuk penjelasan lebih lanjut.',
    sections: [
      ScanExplanationSectionEntity(
        id: 'ringkasan',
        title: 'Ringkasan hasil',
        items: [
          _item('Tes "$title"${values.isEmpty ? '' : ' — $values'}.', 'pasien'),
        ],
      ),
      ScanExplanationSectionEntity(
        id: 'alasan',
        title: 'Kenapa hasilnya begitu',
        items: why,
      ),
      ScanExplanationSectionEntity(
        id: 'langkah',
        title: 'Yang sebaiknya dilakukan',
        items: [for (final t in _nextSteps[status]!) _item(t, 'aturan')],
      ),
    ],
  );
}
