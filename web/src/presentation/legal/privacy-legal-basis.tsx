import { LegalCallout, LegalSection } from './legal-section';

/** Bagian 1: dasar hukum dan prinsip pemrosesan (Server Component). */
export function PrivacyLegalBasis() {
  return (
    <LegalSection id="prinsip" number={1} title="Prinsip Pemrosesan Data Pribadi Kesehatan">
      <p>
        Data kesehatan Anda (riwayat keluhan dan pemilahan tingkat darurat, foto kulit/luka, hasil
        laboratorium) termasuk <strong>Data Pribadi yang Bersifat Spesifik</strong> sesuai Pasal 4
        ayat (2) UU PDP. Kami hanya memproses data Anda setelah Anda menyetujuinya secara jelas
        (persetujuan eksplisit), dan persetujuan itu kami catat waktunya beserta versinya.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <LegalCallout title="Catatan Sistem Tidak Memuat Data Pribadi">
          Log aplikasi dibatasi agar tidak memuat isi keluhan, NIK, atau koordinat mentah.
        </LegalCallout>
        <LegalCallout tone="success" title="Koneksi HTTPS">
          Saat situs diakses melalui HTTPS, data dikirim melalui koneksi terenkripsi. Periksa alamat
          dan ikon keamanan browser sebelum mengirim informasi kesehatan.
        </LegalCallout>
      </div>
    </LegalSection>
  );
}
