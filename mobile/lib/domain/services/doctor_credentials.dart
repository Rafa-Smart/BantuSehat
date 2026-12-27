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
