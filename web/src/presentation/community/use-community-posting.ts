'use client';

import { useState, type FormEvent } from 'react';
import {
  communityJson,
  communityRequest,
  toggleCommunityPostLike,
  toggleCommunityPostSave,
  uploadPostPhotos,
  uploadPostVideo,
  type CommunityPost,
} from '@/composition/community';
import type { CommunityFeedState } from './use-community-feed';

export function useCommunityPosting(feed: CommunityFeedState, router: { push: (href: string) => void }) {
  const { me, feedTab, feedSort, loadFeed, setPosts, setError } = feed;
  const [caption, setCaption] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const [video, setVideo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [activePost, setActivePost] = useState<string | null>(null);
  const openComposer = () => {
    if (!me) { router.push('/masuk'); return; }
    setComposerOpen(true);
    window.setTimeout(() => document.getElementById('community-caption')?.focus(), 0);
  };

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!caption.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const post = await communityRequest<{ id: string }>(
        '/posts',
        communityJson('POST', { caption: caption.trim(), anonymous }),
      );
      if (photos.length || video) {
        try {
          if (photos.length) await uploadPostPhotos(post.id, photos);
          if (video) await uploadPostVideo(post.id, video);
        } catch (cause) {
          setCaption('');
          setPhotos([]);
          setVideo(null);
          setAnonymous(false);
          await loadFeed(feedTab, feedSort);
          setError(
            `Posting terkirim, tetapi media gagal diunggah: ${
              cause instanceof Error ? cause.message : 'coba lagi.'
            }`,
          );
          return;
        }
      }
      setCaption('');
      setPhotos([]);
      setVideo(null);
      setAnonymous(false);
      setComposerOpen(false);
      await loadFeed(feedTab, feedSort);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Posting gagal dikirim.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleLike(post: CommunityPost) {
    if (!me) {
      setError('Masuk untuk menyukai posting.');
      return;
    }
    const prevLiked = Boolean(post.viewer_liked);
    const nextLiked = !prevLiked;
    const prevCount = post.likes_count;
    setPosts((current) =>
      (feedTab === 'liked' && !nextLiked ? current.filter((item) => item.id !== post.id) : current).map((item) =>
        item.id === post.id
          ? {
              ...item,
              viewer_liked: nextLiked,
              likes_count: Math.max(0, prevCount + (nextLiked ? 1 : -1)),
            }
          : item,
      ),
    );
    try {
      await toggleCommunityPostLike(post.id, nextLiked);
    } catch (cause) {
      if (feedTab === 'liked') await loadFeed(feedTab, feedSort);
      else setPosts((current) => current.map((item) =>
        item.id === post.id ? { ...item, viewer_liked: prevLiked, likes_count: prevCount } : item,
      ));
      setError(cause instanceof Error ? cause.message : 'Masuk untuk menyukai posting.');
    }
  }

  async function handleToggleSave(post: CommunityPost) {
    if (!me) {
      setError('Masuk untuk menyimpan posting.');
      return;
    }
    const prevSaved = Boolean(post.viewer_saved);
    const nextSaved = !prevSaved;
    setPosts((current) =>
      feedTab === 'saved' && !nextSaved
        ? current.filter((item) => item.id !== post.id)
        : current.map((item) => (item.id === post.id ? { ...item, viewer_saved: nextSaved } : item)),
    );
    try {
      await toggleCommunityPostSave(post.id, nextSaved);
      setError(nextSaved ? 'Cerita disimpan.' : 'Cerita dihapus dari simpanan.');
    } catch (cause) {
      await loadFeed(feedTab, feedSort);
      setError(cause instanceof Error ? cause.message : 'Gagal memperbarui simpanan.');
    }
  }

  async function editPost(post: CommunityPost) {
    const nextCaption = window.prompt('Ubah cerita:', post.caption)?.trim();
    if (!nextCaption || nextCaption === post.caption) return;
    try {
      await communityRequest(`/posts/${post.id}`, communityJson('PATCH', { caption: nextCaption }));
      await loadFeed(feedTab, feedSort);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Cerita gagal diubah.');
    }
  }

  async function deletePost(post: CommunityPost) {
    if (!window.confirm('Hapus cerita ini secara permanen?')) return;
    try {
      await communityRequest(`/posts/${post.id}`, { method: 'DELETE' });
      await loadFeed(feedTab, feedSort);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Cerita gagal dihapus.');
    }
  }

  const openComments = (postId: string) => {
    setActivePost((current) => current === postId ? null : postId);
    window.setTimeout(() => document.getElementById(`community-comments-${postId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
  };
  const changeCommentCount = (postId: string, delta: number) =>
    setPosts((current) =>
      current.map((item) =>
        item.id === postId
          ? { ...item, comments_count: Math.max(0, (item.comments_count ?? 0) + delta) }
          : item,
      ),
    );

  return {
    caption, setCaption, anonymous, setAnonymous, photos, setPhotos, video, setVideo, busy,
    composerOpen, activePost, openComposer, publish, handleToggleLike, handleToggleSave, editPost,
    deletePost, openComments, changeCommentCount,
  };
}

export type CommunityPostingState = ReturnType<typeof useCommunityPosting>;
