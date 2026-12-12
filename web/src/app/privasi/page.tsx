import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { PublicFooter } from '@/presentation/landing/public-footer';
import { PublicNavbar } from '@/presentation/landing/public-navbar';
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
    <GlassBackdrop className="flex min-h-dvh flex-col">
      <PublicNavbar />

      <main className="flex-1 py-20 lg:py-28">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Header Regulasi */}
          <header className="space-y-4 text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-300">
              <span className="w-2 h-2 rounded-full bg-sky-500" />
              <span>Regulasi Resmi UU PDP No. 27/2022</span>
            </div>
            <h1 className="text-[clamp(2.7rem,5vw,4.8rem)] font-bold text-navy-800 tracking-[-0.05em] leading-[1.08]">
              Kebijakan Privasi
            </h1>
            <p className="text-sm sm:text-base text-text-body leading-relaxed">
              Halaman ini menjelaskan informasi kesehatan yang dipakai HEALTY, alasan pemrosesannya,
              dan pilihan yang tersedia bagi Anda. Data kesehatan termasuk data pribadi yang perlu
              ditangani dengan hati-hati.
            </p>
          </header>

          <PrivacyLegalBasis />

          <PrivacyDataRights />

          <PrivacyAccountDeletion />

          <PrivacyContact />
        </div>
      </main>

      <PublicFooter />
    </GlassBackdrop>
  );
}
