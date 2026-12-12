'use client';

import { useCallback, useEffect, useMemo, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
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
} from '@/composition/community';

export interface CommentThreadParams {
  postId: string;
  me: CommunityMember | null;
  onNotify: (message: string) => void;
  onCountChange?: (delta: number) => void;
}

function useCommentList(postId: string, onNotify: (message: string) => void) {
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [sort, setSort] = useState<CommentSort>('best');
  const [loading, setLoading] = useState(true);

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
  return { comments, setComments, sort, setSort, loading, tree, loadComments };
}

type CommentList = ReturnType<typeof useCommentList>;

function useCommentWriting(params: CommentThreadParams, list: CommentList) {
  const { postId, onNotify, onCountChange } = params;
  const { sort, loadComments } = list;
  const [newBody, setNewBody] = useState('');
  const [replyTarget, setReplyTarget] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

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

  return {
    newBody, setNewBody, replyTarget, setReplyTarget, replyBody, setReplyBody,
    editingId, setEditingId, editBody, setEditBody, submitting,
    handleRootSubmit, handleReplySubmit, handleEditSubmit, handleDelete,
  };
}

function useCommentReactions(
  me: CommunityMember | null,
  onNotify: (message: string) => void,
  setComments: Dispatch<SetStateAction<CommunityComment[]>>,
) {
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

  return { handleToggleLike, handleReport };
}

export function useCommentThread(params: CommentThreadParams) {
  const list = useCommentList(params.postId, params.onNotify);
  const writing = useCommentWriting(params, list);
  const reactions = useCommentReactions(params.me, params.onNotify, list.setComments);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  return { ...list, ...writing, ...reactions, collapsed, setCollapsed };
}

export type CommentThreadState = ReturnType<typeof useCommentThread>;
