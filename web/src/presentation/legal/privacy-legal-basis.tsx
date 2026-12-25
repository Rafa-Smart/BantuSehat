import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { CheckIcon } from '@/presentation/components/icons';

/** Seksi 1: dasar hukum dan prinsip pemrosesan (Server Component). */
export function PrivacyLegalBasis() {
  return (
    <>
      {/* Seksi 1: Dasar Hukum & Prinsip Pemrosesan */}
      <section className="space-y-4 text-left">
        <h2 className="text-xl font-bold text-navy-800">
          1. Prinsip Pemrosesan Data Pribadi Kesehatan
        </h2>
        <p className="text-xs sm:text-sm text-text-body leading-relaxed font-normal">
          Data kesehatan Anda (riwayat keluhan dan pemilahan tingkat darurat, foto kulit/luka, hasil
          laboratorium) termasuk <strong>Data Pribadi yang Bersifat Spesifik</strong> sesuai Pasal 4
          ayat (2) UU PDP. Kami hanya memproses data Anda setelah Anda menyetujuinya secara jelas
          (persetujuan eksplisit), dan persetujuan itu kami catat waktunya beserta versinya.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <FrostedGlassCard padding="p-5" className="space-y-2">
            <div className="flex items-center gap-2 text-sky-700 font-bold text-sm">
              <CheckIcon size={16} />
              <span>Catatan Sistem Tidak Memuat Data Pribadi</span>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              Log aplikasi dibatasi agar tidak memuat isi keluhan, NIK, atau koordinat mentah.
            </p>
          </FrostedGlassCard>

          <FrostedGlassCard padding="p-5" className="space-y-2">
            <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
              <CheckIcon size={16} />
              <span>Koneksi HTTPS</span>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              Saat situs diakses melalui HTTPS, data dikirim melalui koneksi terenkripsi. Periksa alamat dan ikon keamanan browser sebelum mengirim informasi kesehatan.
            </p>
          </FrostedGlassCard>
        </div>
      </section>
    </>
  );
}
