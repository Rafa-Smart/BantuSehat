import { LegalSection } from './legal-section';

/** Bagian 4: kontak petugas perlindungan data. */
export function PrivacyContact() {
  return (
    <LegalSection id="kontak" number={4} title="Petugas Perlindungan Data (DPO)">
      <p>
        Untuk menyampaikan pertanyaan, permohonan ekspor data, atau pengaduan pelanggaran privasi data,
        Anda dapat menghubungi tim legal dan kepatuhan privasi kami melalui email{' '}
        <a href="mailto:privasi@bantusehat.id" className="font-semibold text-sky-800 underline underline-offset-2">privasi@bantusehat.id</a>{' '}
        atau melalui menu Pengaturan di aplikasi.
      </p>
    </LegalSection>
  );
}
