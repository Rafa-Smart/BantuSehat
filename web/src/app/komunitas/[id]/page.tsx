import type { Metadata } from 'next';
import { PublicNavbar } from '@/presentation/landing/public-navbar';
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
    <main className="min-h-[100dvh] pb-24">
      <PublicNavbar />
      <PostDetailScreen postId={id} />
    </main>
  );
}
