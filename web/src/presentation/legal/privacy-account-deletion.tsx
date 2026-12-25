import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { DocumentIcon } from '@/presentation/components/icons';

/** Seksi 3: penghapusan akun berjenjang. */
export function PrivacyAccountDeletion() {
  return (
    <>
      {/* Seksi 3: Penghapusan Akun Berjenjang */}
      <section className="space-y-4 text-left">
        <h2 className="text-xl font-bold text-navy-800">
          3. Penghapusan Akun Berjenjang
        </h2>
        <p className="text-xs sm:text-sm text-text-body leading-relaxed font-normal">
          Saat Anda mengajukan permohonan hapus akun, BantuSehat menghapus data Anda secara otomatis
          dan permanen dalam 4 tahap berjenjang:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FrostedGlassCard padding="p-5" className="space-y-2 border-l-4 border-l-rose-500">
            <div className="flex items-center gap-2">
              <DocumentIcon size={16} className="text-rose-600" />
              <h3 className="font-bold text-sm text-navy-800">
                Penghapusan Berkas Pindaian
              </h3>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              Seluruh foto hasil pindai (hasil lab/LabScan, foto kulit/DermaScan, dan foto luka/WoundScan) dihapus permanen dari penyimpanan terenkripsi kami.
            </p>
          </FrostedGlassCard>

          <FrostedGlassCard padding="p-5" className="space-y-2 border-l-4 border-l-indigo-500">
            <div className="flex items-center gap-2">
              <DocumentIcon size={16} className="text-indigo-600" />
              <h3 className="font-bold text-sm text-navy-800">
                Penghapusan Rekam Medis
              </h3>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              Seluruh riwayat percakapan dengan Dokter AI, ringkasan rekam medis (SOAP), dan jadwal pengingat obat dihapus permanen dari basis data kami.
            </p>
          </FrostedGlassCard>
        </div>
      </section>
    </>
  );
}
