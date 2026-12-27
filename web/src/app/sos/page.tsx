import type { Metadata } from 'next';
import { EmergencySosScreen } from '@/presentation/sos/emergency-sos-screen';
import '@/presentation/sos/sos-page.css';
import { PublicDetailLayout } from '@/presentation/landing/public-detail-layout';

export const metadata: Metadata = {
  title: 'Layanan Darurat 119 & Profil ICE — BantuSehat (MediCore AI)',
  description:
    'Layanan bantuan darurat ambulans 119 Kemenkes RI, pelacakan koordinat GPS penjemputan, data medis darurat ICE, dan panduan P3K resusitasi.',
};

export default function SosPage() {
  return (
    <PublicDetailLayout frame={false}>
      <div className="sos-page">
        <EmergencySosScreen />
      </div>
    </PublicDetailLayout>
  );
}
