'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  buildCommentTree,
  createPostComment,
  listPostComments,
  removeComment,
  reportPostComment,
  toggleCommentLike,
  updateComment,
  type CommentNode,
  type CommentSort,
  type CommunityComment,
  type CommunityMember,
} from '@/data/community/community-api';
import { CommunityIcon } from './community-icon';

const formatTime = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

interface CommentThreadProps {
  postId: string;
  me: CommunityMember | null;
  onNotify: (message: string) => void;
  onCountChange?: (delta: number) => void;
}

export function CommentThread({ postId, me, onNotify, onCountChange }: CommentThreadProps) {
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [sort, setSort] = useState<CommentSort>('best');
  const [loading, setLoading] = useState(true);
  const [newBody, setNewBody] = useState('');
  const [replyTarget, setReplyTarget] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadComments = useCallback(async (activeSort: CommentSort) => {
    setLoading(true);
    try {
      const rows = await listPostComments(postId, activeSort);
      setComments(rows);
    } catch (cause) {
      onNotify(cause instanceof Error ? cause.message : 'Komentar gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [postId, onNotify]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadComments(sort); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadComments, sort]);

  const tree = useMemo(() => buildCommentTree(comments), [comments]);

  async function handleRootSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = newBody.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await createPostComment(postId, trimmed);
      setNewBody('');
      onCountChange?.(1);
      await loadComments(sort);
    } catch (cause) {
      onNotify(cause instanceof Error ? cause.message : 'Komentar gagal dikirim.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReplySubmit(event: FormEvent, parentId: string) {
    event.preventDefault();
    const trimmed = replyBody.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await createPostComment(postId, trimmed, parentId);
      setReplyTarget(null);
      setReplyBody('');
      onCountChange?.(1);
      await loadComments(sort);
    } catch (cause) {
      onNotify(cause instanceof Error ? cause.message : 'Balasan gagal dikirim.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEditSubmit(event: FormEvent, commentId: string) {
    event.preventDefault();
    const trimmed = editBody.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await updateComment(commentId, trimmed);
      setEditingId(null);
      setEditBody('');
      await loadComments(sort);
    } catch (cause) {
      onNotify(cause instanceof Error ? cause.message : 'Komentar gagal diubah.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(commentId: string) {
    if (!window.confirm('Hapus komentar ini? Balasan yang ada akan tetap tersimpan.')) return;
    try {
      await removeComment(commentId);
      onCountChange?.(-1);
      await loadComments(sort);
    } catch (cause) {
      onNotify(cause instanceof Error ? cause.message : 'Komentar gagal dihapus.');
    }
  }

  async function handleToggleLike(comment: CommentNode) {
    if (!me) {
      onNotify('Masuk untuk menyukai komentar.');
      return;
    }
    const prevLiked = Boolean(comment.viewer_liked);
    const nextLiked = !prevLiked;
    const prevCount = comment.likes_count ?? 0;
    setComments((current) =>
      current.map((item) =>
        item.id === comment.id
          ? {
              ...item,
              viewer_liked: nextLiked,
              likes_count: Math.max(0, prevCount + (nextLiked ? 1 : -1)),
            }
          : item,
      ),
    );
    try {
      await toggleCommentLike(comment.id, nextLiked);
    } catch (cause) {
      setComments((current) =>
        current.map((item) =>
          item.id === comment.id
            ? { ...item, viewer_liked: prevLiked, likes_count: prevCount }
            : item,
        ),
      );
      onNotify(cause instanceof Error ? cause.message : 'Gagal memperbarui suka komentar.');
    }
  }

  async function handleReport(commentId: string) {
    const reason = window.prompt('Alasan laporan komentar (minimal 5 karakter):')?.trim();
    if (!reason || reason.length < 5) return;
    try {
      await reportPostComment(commentId, reason);
      onNotify('Laporan komentar diterima.');
    } catch (cause) {
      onNotify(cause instanceof Error ? cause.message : 'Masuk untuk melaporkan komentar.');
    }
  }

  function renderNode(node: CommentNode) {
    const isDeleted = Boolean(node.deleted_at);
    const isCollapsed = Boolean(collapsed[node.id]);
    const depth = Math.min(node.depth ?? 0, 3);
    const indentClass = depth === 0 ? '' : 'ml-4 border-l-2 border-sky-100 pl-3 sm:ml-6 sm:pl-4';

    return (
      <div key={node.id} className={`${indentClass} space-y-2`}>
        <div className="rounded-2xl bg-sky-50/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              {node.author.user_id && !isDeleted ? <Link href={`/komunitas/anggota/${node.author.user_id}`} className="font-bold text-navy-900 hover:underline">{node.author.display_name}</Link> : <span className="font-bold text-navy-900">{node.author.display_name}</span>}
              {node.author.role === 'doctor' && (
                <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                  Dokter
                </span>
              )}
              <span className="text-text-muted">· {formatTime(node.created_at)}</span>
              {node.edited_at && !isDeleted && (
                <span className="text-[11px] italic text-text-muted">(diubah)</span>
              )}
            </div>
            {node.replies.length > 0 && (
              <button
                type="button"
                onClick={() => setCollapsed((prev) => ({ ...prev, [node.id]: !prev[node.id] }))}
                className="text-[11px] font-semibold text-sky-700 hover:underline"
              >
                {isCollapsed ? `Tampilkan ${node.replies.length} balasan` : 'Lipat'}
              </button>
            )}
          </div>

          {editingId === node.id ? (
            <form onSubmit={(event) => void handleEditSubmit(event, node.id)} className="mt-2 flex gap-2">
              <input
                aria-label="Ubah komentar"
                value={editBody}
                onChange={(event) => setEditBody(event.target.value)}
                maxLength={1000}
                className="min-w-0 flex-1 rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-navy-900 px-3 py-1.5 text-xs font-bold text-white"
              >
                Simpan
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setEditBody('');
                }}
                className="rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-text-muted"
              >
                Batal
              </button>
            </form>
          ) : (
            <p
              className={`mt-1 whitespace-pre-wrap break-words text-sm ${
                isDeleted ? 'italic text-text-muted' : 'text-text-body'
              }`}
            >
              {node.body}
            </p>
          )}

          {!isDeleted && editingId !== node.id && (
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold text-sky-700">
              <button
                type="button"
                onClick={() => void handleToggleLike(node)}
                aria-pressed={Boolean(node.viewer_liked)}
                aria-label={`${node.viewer_liked ? 'Batal suka' : 'Suka'} komentar, ${node.likes_count ?? 0} suka`}
                className={`inline-flex items-center gap-1.5 ${node.viewer_liked ? 'text-rose-700' : 'text-sky-700 hover:text-navy-900'}`}
              >
                <CommunityIcon name="heart" className={node.viewer_liked ? 'fill-current' : ''} /> <span>{node.likes_count ?? 0}</span>
              </button>
              {me && (
                <button
                  type="button"
                  onClick={() => {
                    setReplyTarget((prev) => (prev === node.id ? null : node.id));
                    setReplyBody('');
                  }}
                  className="hover:text-navy-900"
                >
                  Balas
                </button>
              )}
              {node.viewer_is_author && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(node.id);
                      setEditBody(node.body);
                    }}
                    className="text-navy-700 hover:underline"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(node.id)}
                    className="text-rose-700 hover:underline"
                  >
                    Hapus
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => void handleReport(node.id)}
                className="ml-auto text-text-muted hover:text-navy-900"
              >
                Laporkan
              </button>
            </div>
          )}

          {replyTarget === node.id && me && (
            <form
              onSubmit={(event) => void handleReplySubmit(event, node.id)}
              className="mt-2.5 flex gap-2"
            >
              <input
                aria-label="Tulis balasan"
                value={replyBody}
                onChange={(event) => setReplyBody(event.target.value)}
                maxLength={1000}
                placeholder={`Balas ${node.author.display_name}…`}
                className="min-w-0 flex-1 rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-navy-900 px-3 py-1.5 text-xs font-bold text-white"
              >
                Kirim
              </button>
            </form>
          )}
        </div>

        {!isCollapsed && node.replies.length > 0 && (
          <div className="space-y-2">{node.replies.map((child) => renderNode(child))}</div>
        )}
      </div>
    );
  }

  return (
    <div className="mt-5 space-y-3 border-t border-sky-100 pt-4">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-navy-900">Diskusi ({comments.filter((c) => !c.deleted_at).length})</span>
        <div className="flex items-center gap-1" aria-label="Urutkan komentar">
          <button
            type="button"
            onClick={() => setSort('best')}
            aria-pressed={sort === 'best'}
            className={`rounded-full px-2.5 py-1 font-bold ${
              sort === 'best' ? 'bg-sky-100 text-navy-900' : 'text-text-muted hover:bg-sky-50'
            }`}
          >
            Terbaik
          </button>
          <button
            type="button"
            onClick={() => setSort('new')}
            aria-pressed={sort === 'new'}
            className={`rounded-full px-2.5 py-1 font-bold ${
              sort === 'new' ? 'bg-sky-100 text-navy-900' : 'text-text-muted hover:bg-sky-50'
            }`}
          >
            Terbaru
          </button>
        </div>
      </div>

      {me && (
        <form onSubmit={(event) => void handleRootSubmit(event)} className="flex gap-2">
          <input
            aria-label="Tulis komentar"
            value={newBody}
            onChange={(event) => setNewBody(event.target.value)}
            maxLength={1000}
            className="min-w-0 flex-1 rounded-xl border border-sky-200 px-3 py-2 text-sm"
            placeholder="Tulis komentar…"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            Kirim
          </button>
        </form>
      )}

      {loading ? (
        <LoadingSkeleton variant="list" count={2} label="Memuat komentar" />
      ) : tree.length === 0 ? (
        <p className="text-xs text-text-muted">Belum ada komentar. Mulai diskusi pertama.</p>
      ) : (
        <div className="space-y-3">{tree.map((node) => renderNode(node))}</div>
      )}
    </div>
  );
}
