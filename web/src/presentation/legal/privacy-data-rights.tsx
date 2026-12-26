import { LegalSection } from './legal-section';

const RIGHTS = [
  {
    title: 'Hak Mengakses & Memperoleh Salinan Data',
    body: 'Anda berhak meminta salinan data riwayat rekam medis SOAP, riwayat skrining foto, dan log kepatuhan obat Anda dalam format terstruktur yang dapat dibaca mesin.',
  },
  {
    title: 'Hak Memperbaiki & Memperbarui Data',
    body: 'Anda berhak memperbarui informasi profil, alergi obat, dan kontak darurat (ICE) kapan pun terjadi perubahan kondisi fisik.',
  },
  {
    title: 'Hak Menarik Kembali Persetujuan',
    body: 'Anda berhak menarik persetujuan pemrosesan data kesehatan melalui menu Pengaturan Privasi di dalam aplikasi tanpa dikenakan biaya atau penalti.',
  },
] as const;

/** Bagian 2: hak subjek data pasien. */
export function PrivacyDataRights() {
  return (
    <LegalSection id="hak-data" number={2} title="Hak Subjek Data Pasien">
      <p>Berdasarkan Bab IV UU PDP, sebagai subjek data Anda memiliki hak-hak fundamental berikut:</p>
      <ol className="space-y-3">
        {RIGHTS.map((right, index) => (
          <li key={right.title} className="flex items-start gap-3 rounded-2xl border border-sky-100 bg-sky-50/50 p-4">
            <span aria-hidden="true" className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-white text-xs font-bold text-sky-700">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div>
              <strong className="block text-navy-900">{right.title}</strong>
              <span className="mt-1 block text-text-muted">{right.body}</span>
            </div>
          </li>
        ))}
      </ol>
    </LegalSection>
  );
}
