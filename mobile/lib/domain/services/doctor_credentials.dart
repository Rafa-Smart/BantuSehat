/// Data murni pengajuan dokter (padanan `doctor-credentials.ts` web): jenis profesi,
/// saran profesi menurut daftar KKI, dan tautan pencarian STR resmi.
library;

/// Halaman pencarian Konsil Kesehatan Indonesia (publik, memakai captcha: hanya bisa dicek manual).
const String kkiCheckUrl = 'https://kki.go.id/cekdokter/form';

const String professionTenagaMedis = 'tenaga_medis';
const String professionTenagaKesehatan = 'tenaga_kesehatan';

const Map<String, String> professionTypeLabels = {
  professionTenagaMedis: 'Tenaga Medis',
  professionTenagaKesehatan: 'Tenaga Kesehatan',
};

/// Nilai tak dikenal (data lama sebelum kolom ada) dianggap tenaga medis, sama seperti bawaan server.
String professionTypeLabel(String? type) =>
    professionTypeLabels[type] ?? professionTypeLabels[professionTenagaMedis]!;

const Map<String, List<String>> professionSuggestions = {
  professionTenagaMedis: [
    'Dokter',
    'Dokter Gigi',
    'Dokter Spesialis Anak',
    'Dokter Spesialis Penyakit Dalam',
    'Dokter Spesialis Obstetri dan Ginekologi',
    'Dokter Spesialis Bedah',
    'Dokter Spesialis Penyakit Jantung dan Pembuluh Darah',
    'Dokter Spesialis Mata',
    'Dokter Spesialis Kedokteran Psikiatri',
    'Dokter Spesialis Neurologi',
    'Dokter Spesialis Dermatologi Venereologi dan Estetika',
    'Dokter Spesialis Telinga Hidung Tenggorok - Bedah Kepala dan Leher',
    'Dokter Spesialis Pulmonologi dan Kedokteran Respirasi',
    'Dokter Spesialis Gizi Klinik',
    'Dokter Spesialis Radiologi',
    'Dokter Spesialis Anestesiologi dan Terapi Intensif',
    'Dokter Spesialis Kedokteran Fisik dan Rehabilitasi',
    'Dokter Spesialis Urologi',
    'Dokter Spesialis Kedokteran Keluarga Layanan Primer',
    'Dokter Gigi Spesialis Ortodonsia',
  ],
  professionTenagaKesehatan: [
    'Perawat',
    'Bidan',
    'Fisioterapis',
    'Apoteker',
    'Tenaga Gizi',
    'Psikolog Klinis',
    'Radiografer',
    'Terapis Wicara',
    'Terapis Okupasional',
    'Optometris',
    'Audiologis',
    'Tenaga Kesehatan Masyarakat',
    'Tenaga Teknologi Laboratorium Medik',
    'Penata Anestesi',
    'Perekam Medis dan Informasi Kesehatan',
    'Tenaga Sanitasi Lingkungan',
    'Epidemiolog Kesehatan',
  ],
};

/// Contoh isian: hanya angka/kode, tanpa tulisan "STR"/"SIP" di depannya.
const String strExample = '3121406324190077';
const String sipExample = 'BDG-2026-19';

final RegExp _labelPrefix = RegExp(
  r'^(STR|SIP)\b[\s:.-]*',
  caseSensitive: false,
);
String _stripLabel(String value) =>
    value.trim().replaceFirst(_labelPrefix, '').trim();

/// Gabungkan nomor STR (wajib) dan SIP (opsional) menjadi satu referensi tersimpan, mis.
/// "STR-3121406324190077 / SIP-BDG-2026-19". Awalan yang terlanjur diketik tidak digandakan.
String composeLicenseReference(String str, String sip) {
  final strNumber = _stripLabel(str);
  final sipNumber = _stripLabel(sip);
  return [
    if (strNumber.isNotEmpty) 'STR-$strNumber',
    if (sipNumber.isNotEmpty) 'SIP-$sipNumber',
  ].join(' / ');
}

/// Urai referensi tersimpan. Data lama tanpa label dianggap nomor STR seluruhnya;
/// `str` kosong berarti dokter hanya mencantumkan SIP (KKI hanya bisa mencari lewat STR).
({String str, String sip}) parseLicenseReference(String? reference) {
  final text = (reference ?? '').trim();
  if (text.isEmpty) return (str: '', sip: '');
  final segments = text
      .split('/')
      .map((part) => part.trim())
      .where((part) => part.isNotEmpty)
      .toList();
  String? labelled(String label) => segments
      .where(
        (part) => RegExp('^$label\\b', caseSensitive: false).hasMatch(part),
      )
      .firstOrNull;
  final strSegment = labelled('STR');
  final sipSegment = labelled('SIP');
  if (strSegment == null && sipSegment == null) return (str: text, sip: '');
  return (
    str: strSegment == null ? '' : _stripLabel(strSegment),
    sip: sipSegment == null ? '' : _stripLabel(sipSegment),
  );
}
