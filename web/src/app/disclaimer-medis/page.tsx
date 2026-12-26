import { DisclaimerEmergency } from '@/presentation/legal/disclaimer-emergency';
import { DisclaimerCdss, DisclaimerLiability, DisclaimerRegulation } from '@/presentation/legal/disclaimer-sections';
import { LegalPage, type LegalTocItem } from '@/presentation/legal/legal-page';

export const metadata = {
  title: 'Disclaimer Medis & Batas Tanggung Jawab | BantuSehat MediCore AI',
  description:
    'Pernyataan batas tanggung jawab klinis, status CDSS non-diagnosis, regulasi KMK 1186 & BPOM, dan protokol kegawatdaruratan 119 pada platform BantuSehat.',
};

const TOC: LegalTocItem[] = [
  { id: 'darurat-title', label: 'Darurat 119' },
  { id: 'cdss', label: '1. Status CDSS' },
  { id: 'regulasi', label: '2. Regulasi' },
  { id: 'tanggung-jawab', label: '3. Tanggung jawab' },
];

export default function DisclaimerMedisPage() {
  return (
    <LegalPage
      eyebrow="Standar Keselamatan Pasien & Etika Medis"
      title="Disclaimer Medis & Batas Tanggung Jawab"
      intro="Mohon membaca pernyataan ini dengan saksama sebelum menggunakan layanan BantuSehat (MediCore AI). Penggunaan platform ini tunduk pada batas-batas klinis, etika kedokteran, dan regulasi kesehatan yang berlaku di Republik Indonesia."
      toc={TOC}
    >
      <DisclaimerEmergency />
      <DisclaimerCdss />
      <DisclaimerRegulation />
      <DisclaimerLiability />
    </LegalPage>
  );
}
