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
          HEALTY menerapkan mekanisme pemusnahan data otomatis 4 tahap berjenjang ketika Anda
          mengajukan permohonan hapus akun:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FrostedGlassCard padding="p-5" className="space-y-2 border-l-4 border-l-rose-500">
            <div className="flex items-center gap-2">
              <DocumentIcon size={16} className="text-rose-600" />
              <h3 className="font-bold text-sm text-navy-800">
                Pemusnahan Berkas Scan
              </h3>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              Seluruh file citra hasil scan (LabScan, foto lesi kulit DermaScan, dan WoundScan) dimusnahkan secara permanen dari server bucket terenkripsi.
            </p>
          </FrostedGlassCard>

          <FrostedGlassCard padding="p-5" className="space-y-2 border-l-4 border-l-indigo-500">
            <div className="flex items-center gap-2">
              <DocumentIcon size={16} className="text-indigo-600" />
              <h3 className="font-bold text-sm text-navy-800">
                Pemusnahan Rekam Medis SOAP
              </h3>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              Seluruh transkrip konsultasi triase chatbot, ringkasan rekam medis elektronik SOAP, dan jadwal pengingat obat dihapus permanen dari PostgreSQL.
            </p>
          </FrostedGlassCard>
        </div>
      </section>
    </>
  );
}
