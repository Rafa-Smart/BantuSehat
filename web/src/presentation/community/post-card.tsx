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
      className={`overflow-hidden rounded-2xl border border-sky-100 bg-white ${
        compact ? 'shadow-none' : 'shadow-[0_8px_28px_rgba(29,83,101,0.05)]'
      }`}
    >
      <div className={`flex items-center gap-3 ${compact ? 'p-4 pb-2' : 'p-5 sm:p-6'}`}>
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-100 text-lg font-bold text-navy-800">
          {post.author.display_name?.[0]?.toUpperCase() ?? 'A'}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-navy-900">
            {post.author.display_name}{' '}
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

      {post.image_url && (
        <Image
          src={post.image_url}
          alt="Foto yang dibagikan penulis"
          width={1200}
          height={700}
          unoptimized
          className={`${compact ? 'max-h-[320px]' : 'max-h-[540px]'} w-full bg-sky-50 object-cover`}
        />
      )}

      <div className={compact ? 'p-4 pt-2' : 'p-5 pt-3 sm:p-6'}>
        <p className="whitespace-pre-wrap break-words leading-relaxed text-text-body">{post.caption}</p>

        <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-sky-100 pt-4 text-sm font-semibold text-sky-700">
          <button
            type="button"
            onClick={() => void onToggleLike(post)}
            aria-pressed={liked}
            className={liked ? 'font-bold text-navy-900 underline' : 'text-sky-700 hover:text-navy-900'}
          >
            {liked ? 'Disukai' : 'Suka'} · {post.likes_count}
          </button>

          <button
            type="button"
            onClick={() => onToggleComments(post.id)}
            aria-expanded={commentsOpen}
            className="hover:text-navy-900"
          >
            Komentar{commentCount > 0 ? ` · ${commentCount}` : ''}
          </button>

          <button
            type="button"
            onClick={() => void onToggleSave(post)}
            aria-pressed={saved}
            className={saved ? 'font-bold text-teal-800 underline' : 'text-sky-700 hover:text-navy-900'}
          >
            {saved ? 'Tersimpan' : 'Simpan'}
          </button>

          <button
            type="button"
            onClick={() => void handleShare()}
            className="hover:text-navy-900"
          >
            Bagikan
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
            className="ml-auto text-text-muted hover:text-navy-900"
          >
            Laporkan
          </button>
        </div>

        {commentsOpen && (
          <CommentThread
            postId={post.id}
            me={me}
            onNotify={onNotify}
            onCountChange={(delta) => onCommentCountChange?.(post.id, delta)}
          />
        )}
      </div>
    </article>
  );
}
