import type { Metadata } from 'next';
import { PublicNavbar } from '@/presentation/landing/public-navbar';
import { CommunityScreen } from '@/presentation/community/community-screen';

export const metadata: Metadata = {
  title: 'Komunitas — BantuSehat',
  description: 'Diskusi kesehatan, berbagi pengalaman, dan temukan dokter terverifikasi di BantuSehat.',
};

export default function CommunityPage() {
  return <main className="min-h-[100dvh] pb-24"><PublicNavbar /><CommunityScreen /></main>;
}
