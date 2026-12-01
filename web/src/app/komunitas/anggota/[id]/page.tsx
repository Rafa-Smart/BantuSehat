import type { Metadata } from 'next';
import { PublicNavbar } from '@/presentation/landing/public-navbar';
import { MemberProfileScreen } from '@/presentation/community/member-profile-screen';

export const metadata: Metadata = { title: 'Profil Anggota Komunitas — BantuSehat' };

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <main className="min-h-[100dvh]"><PublicNavbar /><MemberProfileScreen memberId={id} /></main>;
}
