import type { Metadata } from 'next';
import { PublicDetailLayout } from '@/presentation/landing/public-detail-layout';
import { MemberProfileScreen } from '@/presentation/community/member-profile-screen';

export const metadata: Metadata = { title: 'Profil Anggota Komunitas — BantuSehat' };

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PublicDetailLayout navbar={false}>
      <MemberProfileScreen memberId={id} />
    </PublicDetailLayout>
  );
}
