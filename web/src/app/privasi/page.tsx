import { LegalPage, type LegalTocItem } from '@/presentation/legal/legal-page';
import { PrivacyAccountDeletion } from '@/presentation/legal/privacy-account-deletion';
import { PrivacyContact } from '@/presentation/legal/privacy-contact';
import { PrivacyDataRights } from '@/presentation/legal/privacy-data-rights';
import { PrivacyLegalBasis } from '@/presentation/legal/privacy-legal-basis';

export const metadata = {
  title: 'Kebijakan Privasi | BantuSehat MediCore AI',
  description:
    'Kebijakan perlindungan data pribadi dan data kesehatan pasien sesuai UU PDP No. 27/2022 pada platform BantuSehat.',
};

const TOC: LegalTocItem[] = [
  { id: 'prinsip', label: '1. Prinsip pemrosesan' },
  { id: 'hak-data', label: '2. Hak Anda' },
  { id: 'hapus-akun', label: '3. Hapus akun' },
  { id: 'kontak', label: '4. Kontak DPO' },
];

export default function PrivasiPage() {
  return (
    <LegalPage
      eyebrow="Regulasi Resmi UU PDP No. 27/2022"
      title="Kebijakan Privasi"
      intro="Halaman ini menjelaskan informasi kesehatan yang dipakai BantuSehat, alasan pemrosesannya, dan pilihan yang tersedia bagi Anda. Data kesehatan termasuk data pribadi yang perlu ditangani dengan hati-hati."
      toc={TOC}
    >
      <PrivacyLegalBasis />
      <PrivacyDataRights />
      <PrivacyAccountDeletion />
      <PrivacyContact />
    </LegalPage>
  );
}
