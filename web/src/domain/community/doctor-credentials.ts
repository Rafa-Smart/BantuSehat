/** Data murni untuk pengajuan dokter: jenis profesi, daftar profesi KKI, dan tautan cek validitas STR. */

export type ProfessionType = 'tenaga_medis' | 'tenaga_kesehatan';

/** Halaman pencarian resmi Konsil Kesehatan Indonesia (publik, memakai captcha sehingga hanya bisa dicek manual). */
export const KKI_CHECK_URL = 'https://kki.go.id/cekdokter/form';

export const PROFESSION_TYPE_LABEL: Record<ProfessionType, string> = {
  tenaga_medis: 'Tenaga Medis',
  tenaga_kesehatan: 'Tenaga Kesehatan',
};

/** Nilai tak dikenal (data lama sebelum kolom ada) dianggap tenaga medis, sama seperti bawaan server. */
export function professionTypeLabel(type: string | null | undefined): string {
  return PROFESSION_TYPE_LABEL[(type as ProfessionType) ?? 'tenaga_medis'] ?? PROFESSION_TYPE_LABEL.tenaga_medis;
}

/** Pilihan profesi sesuai daftar di situs KKI, dipakai sebagai saran isian (tetap boleh diketik bebas). */
export const PROFESSION_SUGGESTIONS: Record<ProfessionType, readonly string[]> = {
  tenaga_medis: [
    'Dokter', 'Dokter Gigi', 'Dokter Spesialis Anak', 'Dokter Spesialis Penyakit Dalam',
    'Dokter Spesialis Obstetri dan Ginekologi', 'Dokter Spesialis Bedah',
    'Dokter Spesialis Penyakit Jantung dan Pembuluh Darah', 'Dokter Spesialis Mata',
    'Dokter Spesialis Kedokteran Psikiatri', 'Dokter Spesialis Neurologi',
    'Dokter Spesialis Dermatologi Venereologi dan Estetika',
    'Dokter Spesialis Telinga Hidung Tenggorok - Bedah Kepala dan Leher',
    'Dokter Spesialis Pulmonologi dan Kedokteran Respirasi', 'Dokter Spesialis Gizi Klinik',
    'Dokter Spesialis Radiologi', 'Dokter Spesialis Anestesiologi dan Terapi Intensif',
    'Dokter Spesialis Kedokteran Fisik dan Rehabilitasi', 'Dokter Spesialis Urologi',
    'Dokter Spesialis Kedokteran Keluarga Layanan Primer', 'Dokter Gigi Spesialis Ortodonsia',
  ],
  tenaga_kesehatan: [
    'Perawat', 'Bidan', 'Fisioterapis', 'Apoteker', 'Tenaga Gizi', 'Psikolog Klinis',
    'Radiografer', 'Terapis Wicara', 'Terapis Okupasional', 'Optometris', 'Audiologis',
    'Tenaga Kesehatan Masyarakat', 'Tenaga Teknologi Laboratorium Medik', 'Penata Anestesi',
    'Perekam Medis dan Informasi Kesehatan', 'Tenaga Sanitasi Lingkungan', 'Epidemiolog Kesehatan',
  ],
};
