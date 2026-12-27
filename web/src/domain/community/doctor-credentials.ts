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

/** Contoh yang ditampilkan di form: hanya angka/kode, tanpa tulisan "STR"/"SIP" di depannya. */
export const STR_EXAMPLE = '3121406324190077';
export const SIP_EXAMPLE = 'BDG-2026-19';

const LABEL_PREFIX = /^(STR|SIP)\b[\s:.-]*/i;
const stripLabel = (value: string) => value.trim().replace(LABEL_PREFIX, '').trim();

/**
 * Gabungkan nomor STR (wajib) dan SIP (opsional) menjadi satu referensi tersimpan, mis.
 * "STR-3121406324190077 / SIP-BDG-2026-19". Awalan "STR"/"SIP" yang terlanjur diketik tidak digandakan.
 */
export function composeLicenseReference(str: string, sip: string): string {
  const parts: string[] = [];
  const strNumber = stripLabel(str);
  const sipNumber = stripLabel(sip);
  if (strNumber) parts.push(`STR-${strNumber}`);
  if (sipNumber) parts.push(`SIP-${sipNumber}`);
  return parts.join(' / ');
}

/**
 * Urai referensi tersimpan. Data lama tanpa label dianggap nomor STR seluruhnya.
 * `str` kosong berarti dokter hanya mencantumkan SIP (KKI hanya bisa mencari lewat STR).
 */
export function parseLicenseReference(reference: string | null | undefined): { str: string; sip: string } {
  const text = (reference ?? '').trim();
  if (!text) return { str: '', sip: '' };
  const segments = text.split('/').map((part) => part.trim()).filter(Boolean);
  const strSegment = segments.find((part) => /^STR\b/i.test(part));
  const sipSegment = segments.find((part) => /^SIP\b/i.test(part));
  if (!strSegment && !sipSegment) return { str: text, sip: '' };
  return { str: strSegment ? stripLabel(strSegment) : '', sip: sipSegment ? stripLabel(sipSegment) : '' };
}
