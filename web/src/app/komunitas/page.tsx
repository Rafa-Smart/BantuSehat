import type { Metadata } from 'next';
import { CommunityScreen } from '@/presentation/community/community-screen';

export const metadata: Metadata = {
  title: 'Komunitas — BantuSehat',
  description: 'Diskusi kesehatan, berbagi pengalaman, dan temukan dokter terverifikasi di BantuSehat.',
};

export default function CommunityPage() {
  return <main><CommunityScreen /></main>;
}
