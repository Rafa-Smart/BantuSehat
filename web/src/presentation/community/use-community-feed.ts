'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { matchesCommunitySearch } from '@/domain/community/community-feed-logic';
import type { CommunityView } from '@/domain/community/community-view';
import {
  listCommunityPosts,
  listFollowedCommunityPosts,
  listLikedCommunityPosts,
  listSavedCommunityPosts,
  type CommunityPost,
  type FeedSort,
} from '@/composition/community';
import { useCommunityDirectoryData } from './use-community-directory-data';

export type FeedTab = 'all' | 'saved' | 'following' | 'liked';
type FeedSelection = { tab: FeedTab; sort: FeedSort; search: string; key: string };
const fetchFeed = (tab: FeedTab, sort: FeedSort, search = '') => {
  if (tab === 'saved') return listSavedCommunityPosts(30);
  if (tab === 'liked') return listLikedCommunityPosts(30);
  if (tab === 'following') return listFollowedCommunityPosts(30);
  return listCommunityPosts(sort, 30, 0, search);
};

export function useCommunityFeed() {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const directory = useCommunityDirectoryData();
  const [error, setError] = useState('');
  const [feedLoadFailed, setFeedLoadFailed] = useState(false);
  const [feedTab, setFeedTab] = useState<FeedTab>('all');
  const [view, setView] = useState<CommunityView>('for-you');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [feedSort, setFeedSort] = useState<FeedSort>('new');
  const [compactPosts, setCompactPosts] = useState(false);
  const [settledFeedKey, setSettledFeedKey] = useState<string | null>(null);
  const requests = useRef<{ version: number; selection: FeedSelection | null }>({ version: 0, selection: null });
  const feedKey = JSON.stringify([feedTab, feedSort, debouncedSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadFeed = useCallback(async () => {
    const state = requests.current;
    const { selection } = state;
    if (!selection) return;
    const version = ++state.version;
    try {
      const nextPosts = await fetchFeed(selection.tab, selection.sort, selection.search);
      if (version !== state.version) return;
      setPosts(nextPosts);
      setFeedLoadFailed(false);
    } catch (cause) {
      if (version !== state.version) return;
      setFeedLoadFailed(true);
      setError(cause instanceof Error ? cause.message : 'Feed belum dapat dimuat.');
    } finally {
      if (version === state.version) setSettledFeedKey(selection.key);
    }
  }, []);

  const { loadDirectory } = directory;
  const load = useCallback(async () => {
    await Promise.all([loadFeed(), loadDirectory()]);
  }, [loadFeed, loadDirectory]);

  useEffect(() => {
    const state = requests.current;
    state.selection = { tab: feedTab, sort: feedSort, search: debouncedSearch, key: feedKey };
    const timer = window.setTimeout(() => void loadFeed(), 0);
    return () => {
      window.clearTimeout(timer);
      state.selection = null;
      state.version++;
    };
  }, [debouncedSearch, feedKey, feedSort, feedTab, loadFeed]);

  const selectSort = (sort: FeedSort) => {
    setView('for-you');
    setFeedTab('all');
    setFeedSort(sort);
  };
  const visiblePosts = useMemo(
    () => posts.filter((post) => matchesCommunitySearch(post.caption, post.author.display_name, search)),
    [posts, search],
  );

  return {
    ...directory, posts, setPosts, feedLoading: feedKey !== settledFeedKey,
    error, setError, feedLoadFailed, feedTab, setFeedTab, view, setView, search, setSearch, feedSort,
    compactPosts, setCompactPosts, loadFeed, load, selectSort, visiblePosts,
  };
}

export type CommunityFeedState = ReturnType<typeof useCommunityFeed>;
