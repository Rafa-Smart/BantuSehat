import { LegalCallout, LegalSection } from './legal-section';

/** Bagian 3: penghapusan akun berjenjang. */
export function PrivacyAccountDeletion() {
  return (
    <LegalSection id="hapus-akun" number={3} title="Penghapusan Akun Berjenjang">
      <p>
        Saat Anda mengajukan permohonan hapus akun, BantuSehat menghapus data Anda secara otomatis
        dan permanen dalam 4 tahap berjenjang:
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <LegalCallout tone="danger" title="Penghapusan Berkas Pindaian">
          Seluruh foto hasil pindai (hasil lab/LabScan, foto kulit/DermaScan, dan foto luka/WoundScan)
          dihapus permanen dari penyimpanan terenkripsi kami.
        </LegalCallout>
        <LegalCallout title="Penghapusan Rekam Medis">
          Seluruh riwayat percakapan dengan Dokter AI, ringkasan rekam medis (SOAP), dan jadwal
          pengingat obat dihapus permanen dari basis data kami.
        </LegalCallout>
      </div>
    </LegalSection>
  );
}
