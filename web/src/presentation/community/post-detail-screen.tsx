'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  communityJson,
  communityRequest,
  getCommunityPost,
  toggleCommunityPostLike,
  toggleCommunityPostSave,
  type CommunityMember,
  type CommunityPost,
} from '@/composition/community';
import { WorkspacePageHeader, workspaceHeaderAction } from '../workspace/workspace-page-header';
import { PostCard } from './post-card';

export function PostDetailScreen({ postId }: { postId: string }) {
  const router = useRouter();
  const [post, setPost] = useState<CommunityPost | null>(null);
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [postRes, meRes] = await Promise.allSettled([
      getCommunityPost(postId),
      communityRequest<CommunityMember>('/me'),
    ]);
    if (postRes.status === 'fulfilled') setPost(postRes.value);
    else setNotice(postRes.reason instanceof Error ? postRes.reason.message : 'Cerita tidak ditemukan.');
    if (meRes.status === 'fulfilled') setMe(meRes.value);
    setLoading(false);
  }, [postId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function handleToggleLike(target: CommunityPost) {
    if (!me) {
      setNotice('Masuk untuk menyukai posting.');
      return;
    }
    const prevLiked = Boolean(target.viewer_liked);
    const nextLiked = !prevLiked;
    const prevCount = target.likes_count;
    setPost({
      ...target,
      viewer_liked: nextLiked,
      likes_count: Math.max(0, prevCount + (nextLiked ? 1 : -1)),
    });
    try {
      await toggleCommunityPostLike(target.id, nextLiked);
    } catch {
      setPost(target);
      setNotice('Gagal memperbarui suka.');
    }
  }

  async function handleToggleSave(target: CommunityPost) {
    if (!me) {
      setNotice('Masuk untuk menyimpan posting.');
      return;
    }
    const prevSaved = Boolean(target.viewer_saved);
    const nextSaved = !prevSaved;
    setPost({ ...target, viewer_saved: nextSaved });
    try {
      await toggleCommunityPostSave(target.id, nextSaved);
      setNotice(nextSaved ? 'Cerita disimpan.' : 'Cerita dihapus dari simpanan.');
    } catch {
      setPost(target);
      setNotice('Gagal menyimpan posting.');
    }
  }

  async function handleEdit(target: CommunityPost) {
    const nextCaption = window.prompt('Ubah cerita:', target.caption)?.trim();
    if (!nextCaption || nextCaption === target.caption) return;
    try {
      await communityRequest(`/posts/${target.id}`, communityJson('PATCH', { caption: nextCaption }));
      await load();
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'Cerita gagal diubah.');
    }
  }

  async function handleDelete(target: CommunityPost) {
    if (!window.confirm('Hapus cerita ini secara permanen?')) return;
    try {
      await communityRequest(`/posts/${target.id}`, { method: 'DELETE' });
      router.push('/komunitas');
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'Cerita gagal dihapus.');
    }
  }

  return (
    <>
      <WorkspacePageHeader
        title="Diskusi Komunitas"
        actions={<Link href="/komunitas" className={workspaceHeaderAction}>← Kembali ke Komunitas</Link>}
      />
      <div className="mx-auto w-full max-w-4xl space-y-4">
        {notice && (
          <p role="status" className="rounded-2xl bg-sky-50 px-5 py-3 text-sm text-navy-800">
            {notice}
          </p>
        )}

        {loading ? (
          <LoadingSkeleton variant="cards" count={1} label="Memuat cerita" />
        ) : post ? (
          <PostCard
            post={post}
            me={me}
            commentsOpen
            showDetailLink={false}
            onToggleComments={() => {}}
            onToggleLike={handleToggleLike}
            onToggleSave={handleToggleSave}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onCommentCountChange={(_, delta) =>
              setPost((current) =>
                current
                  ? { ...current, comments_count: Math.max(0, (current.comments_count ?? 0) + delta) }
                  : current,
              )
            }
            onNotify={setNotice}
          />
        ) : (
          <div className="rounded-2xl border border-sky-100 bg-white p-8 text-center text-sm text-text-muted">
            Cerita tidak ditemukan atau sudah dihapus.
          </div>
        )}
      </div>
    </>
  );
}
