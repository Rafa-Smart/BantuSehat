'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  communityJson,
  communityRequest,
  type CommunityMember,
  type CommunityPost,
} from '@/data/community/community-api';
import { CommentThread } from './comment-thread';
import { CommunityIcon } from './community-icon';

const formatTime = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export interface PostCardProps {
  post: CommunityPost;
  me: CommunityMember | null;
  compact?: boolean;
  commentsOpen: boolean;
  showDetailLink?: boolean;
  onToggleComments: (postId: string) => void;
  onToggleLike: (post: CommunityPost) => Promise<void>;
  onToggleSave: (post: CommunityPost) => Promise<void>;
  onEdit: (post: CommunityPost) => Promise<void>;
  onDelete: (post: CommunityPost) => Promise<void>;
  onCommentCountChange?: (postId: string, delta: number) => void;
  onNotify: (message: string) => void;
}

export function PostCard({
  post,
  me,
  compact = false,
  commentsOpen,
  showDetailLink = true,
  onToggleComments,
  onToggleLike,
  onToggleSave,
  onEdit,
  onDelete,
  onCommentCountChange,
  onNotify,
}: PostCardProps) {
  async function handleShare() {
    const shareUrl = `${window.location.origin}/komunitas/${post.id}`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Cerita Komunitas BantuSehat',
          text: post.caption.slice(0, 140),
          url: shareUrl,
        });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        onNotify('Tautan cerita disalin ke papan klip.');
        return;
      }
      onNotify(`Bagikan tautan: ${shareUrl}`);
    } catch {
      // User cancelled native share sheet or clipboard unavailable
    }
  }

  async function handleReport() {
    const reason = window.prompt('Alasan laporan (minimal 5 karakter):')?.trim();
    if (!reason || reason.length < 5) return;
    try {
      await communityRequest(`/posts/${post.id}/report`, communityJson('POST', { reason }));
      onNotify('Laporan diterima.');
    } catch {
      onNotify('Masuk untuk melaporkan posting.');
    }
  }

  const liked = Boolean(post.viewer_liked);
  const saved = Boolean(post.viewer_saved);
  const commentCount = post.comments_count ?? 0;

  return (
    <article
      className={`overflow-hidden rounded-[24px] border border-slate-200 bg-white ${
        compact ? 'shadow-none' : 'shadow-[0_8px_28px_rgba(29,83,101,0.05)]'
      }`}
    >
      <div className={`flex items-center gap-3 ${compact ? 'p-4 pb-2' : 'p-4 pb-2 sm:px-5 sm:pt-5'}`}>
        {post.author.user_id && !post.anonymous ? <Link href={`/komunitas/anggota/${post.author.user_id}`} aria-label={`Profil ${post.author.display_name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-100 text-lg font-bold text-navy-800 hover:bg-sky-200">{post.author.display_name?.[0]?.toUpperCase() ?? 'A'}</Link> : <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-100 text-lg font-bold text-navy-800">{post.author.display_name?.[0]?.toUpperCase() ?? 'A'}</div>}
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-navy-900">
            {post.author.user_id && !post.anonymous ? <Link href={`/komunitas/anggota/${post.author.user_id}`} className="hover:underline">{post.author.display_name}</Link> : post.author.display_name}{' '}
            {post.author.role === 'doctor' && (
              <span className="ml-1 rounded-full bg-teal-50 px-2 py-1 text-[11px] font-bold text-teal-800">
                Dokter terverifikasi
              </span>
            )}
          </p>
          <p className="text-xs text-text-muted">{formatTime(post.created_at)}</p>
        </div>
        {showDetailLink && (
          <Link
            href={`/komunitas/${post.id}`}
            className="text-xs font-semibold text-sky-700 hover:underline"
          >
            Buka
          </Link>
        )}
      </div>

      <div className={compact ? 'p-4 pt-2' : 'px-4 pb-4 pt-1 sm:px-5 sm:pb-5'}>
        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800">{post.caption}</p>

        <PostMedia post={post} compact={compact} />

        <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-sm font-semibold text-slate-600">
          <button
            type="button"
            onClick={() => void onToggleLike(post)}
            aria-pressed={liked}
            aria-label={liked ? `Disukai, ${post.likes_count} suka` : `Suka, ${post.likes_count} suka`}
            title={liked ? 'Disukai' : 'Suka'}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 hover:bg-rose-50 ${liked ? 'bg-rose-50 text-rose-700' : ''}`}
          >
            <CommunityIcon name="heart" className={liked ? 'fill-current' : ''} /> <span>{post.likes_count}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleComments(post.id)}
            aria-expanded={commentsOpen}
            aria-label={`Komentar, ${commentCount}`}
            title="Komentar"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 hover:bg-sky-50"
          >
            <CommunityIcon name="comment" /> <span>{commentCount}</span>
          </button>

          <button
            type="button"
            onClick={() => void onToggleSave(post)}
            aria-pressed={saved}
            aria-label={saved ? 'Tersimpan' : 'Simpan'}
            title={saved ? 'Tersimpan' : 'Simpan'}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-teal-50 ${saved ? 'bg-teal-50 text-teal-800' : ''}`}
          >
            <CommunityIcon name="bookmark" className={saved ? 'fill-current' : ''} />
          </button>

          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Bagikan"
            title="Bagikan"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-sky-50"
          >
            <CommunityIcon name="share" />
          </button>

          {post.viewer_is_author && (
            <>
              <button
                type="button"
                onClick={() => void onEdit(post)}
                className="text-navy-700 hover:underline"
              >
                Ubah
              </button>
              <button
                type="button"
                onClick={() => void onDelete(post)}
                className="text-rose-700 hover:underline"
              >
                Hapus
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => void handleReport()}
            className="ml-auto text-xs text-text-muted hover:text-navy-900"
          >
            Laporkan
          </button>
        </div>

        {commentsOpen && (
          <div id={`community-comments-${post.id}`}>
            <CommentThread
              postId={post.id}
              me={me}
              onNotify={onNotify}
              onCountChange={(delta) => onCommentCountChange?.(post.id, delta)}
            />
          </div>
        )}
      </div>
    </article>
  );
}

function PostMedia({ post, compact }: { post: CommunityPost; compact?: boolean }) {
  const items = post.media_items?.length
    ? post.media_items
    : post.image_url
      ? [{ url: post.image_url, type: 'image' as const }]
      : [];
  if (!items.length) return null;
  const images = items.filter((item) => item.type === 'image');
  const videos = items.filter((item) => item.type === 'video');
  const height = compact ? 'max-h-[320px]' : 'max-h-[540px]';
  return (
    <div className="mt-4 space-y-2">
      {images.length === 1 && images[0] && (
        <Image
          src={images[0].url}
          alt="Foto yang dibagikan penulis"
          width={1200}
          height={700}
          unoptimized
          className={`${height} w-full rounded-2xl border border-slate-100 bg-sky-50 object-contain`}
        />
      )}
      {images.length > 1 && (
        <div className={`grid gap-1.5 ${images.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
          {images.map((image, index) => (
            <Image
              key={image.url}
              src={image.url}
              alt={`Foto ${index + 1} dari ${images.length}`}
              width={600}
              height={450}
              unoptimized
              className="aspect-[4/3] w-full rounded-xl border border-slate-100 bg-sky-50 object-cover"
            />
          ))}
        </div>
      )}
      {videos.map((video) => (
        <video
          key={video.url}
          src={video.url}
          controls
          preload="metadata"
          playsInline
          className={`${height} w-full rounded-2xl border border-slate-100 bg-black`}
        />
      ))}
    </div>
  );
}
