import type { Metadata } from 'next';
import { PublicDetailLayout } from '@/presentation/landing/public-detail-layout';
import { PostDetailScreen } from '@/presentation/community/post-detail-screen';

export const metadata: Metadata = {
  title: 'Diskusi Komunitas — BantuSehat',
  description: 'Baca cerita dan diskusi lengkap di Ruang Komunitas BantuSehat.',
};

export default async function CommunityPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <PublicDetailLayout>
      <PostDetailScreen postId={id} />
    </PublicDetailLayout>
  );
}
