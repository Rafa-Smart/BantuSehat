import { PublicDetailLayout } from '@/presentation/landing/public-detail-layout';
import { WorkspacePageHeader } from '@/presentation/workspace/workspace-page-header';
import { PrivacyAccountDeletion } from '@/presentation/legal/privacy-account-deletion';
import { PrivacyContact } from '@/presentation/legal/privacy-contact';
import { PrivacyDataRights } from '@/presentation/legal/privacy-data-rights';
import { PrivacyLegalBasis } from '@/presentation/legal/privacy-legal-basis';

export const metadata = {
  title: 'Kebijakan Privasi | BantuSehat MediCore AI',
  description:
    'Kebijakan perlindungan data pribadi dan data kesehatan pasien sesuai UU PDP No. 27/2022 pada platform BantuSehat.',
};

export default function PrivasiPage() {
  return (
    <PublicDetailLayout footer>
      <WorkspacePageHeader
        title="Kebijakan Privasi"
        eyebrow="Regulasi Resmi UU PDP No. 27/2022"
        description="Halaman ini menjelaskan informasi kesehatan yang dipakai BantuSehat, alasan pemrosesannya, dan pilihan yang tersedia bagi Anda. Data kesehatan termasuk data pribadi yang perlu ditangani dengan hati-hati."
      />
      <div className="mx-auto max-w-5xl space-y-8 sm:space-y-10">
      <PrivacyLegalBasis />

      <PrivacyDataRights />

      <PrivacyAccountDeletion />

      <PrivacyContact />
      </div>
    </PublicDetailLayout>
  );
}
