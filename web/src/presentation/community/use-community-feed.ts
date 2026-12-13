'use client';

import { useCallback, useEffect, useState } from 'react';
import { matchesCommunitySearch } from '@/domain/community/community-feed-logic';
import type { CommunityView } from '@/domain/community/community-view';
import {
  communityRequest,
  listCommunityPosts,
  listFollowedCommunityPosts,
  listLikedCommunityPosts,
  listSavedCommunityPosts,
  type Appointment,
  type CommunityMember,
  type CommunityPost,
  type FeedSort,
} from '@/composition/community';

export type FeedTab = 'all' | 'saved' | 'following' | 'liked';
const fetchFeed = (tab: FeedTab, sort: FeedSort, search = '') => {
  if (tab === 'saved') return listSavedCommunityPosts(30);
  if (tab === 'liked') return listLikedCommunityPosts(30);
  if (tab === 'following') return listFollowedCommunityPosts(30);
  return listCommunityPosts(sort, 30, 0, search);
};

export function useCommunityFeed() {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [doctors, setDoctors] = useState<CommunityMember[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [profileName, setProfileName] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [error, setError] = useState('');
  const [feedLoadFailed, setFeedLoadFailed] = useState(false);
  const [feedTab, setFeedTab] = useState<FeedTab>('all');
  const [view, setView] = useState<CommunityView>('for-you');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [feedSort, setFeedSort] = useState<FeedSort>('new');
  const [compactPosts, setCompactPosts] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadFeed = useCallback(async (tab: FeedTab, sort: FeedSort) => {
    try {
      const nextPosts = await fetchFeed(tab, sort, debouncedSearch);
      setPosts(nextPosts);
      setFeedLoadFailed(false);
    } catch (cause) {
      setFeedLoadFailed(true);
      setError(cause instanceof Error ? cause.message : 'Feed belum dapat dimuat.');
    }
  }, [debouncedSearch]);

  const load = useCallback(async () => {
    const results = await Promise.allSettled([
      fetchFeed(feedTab, feedSort, debouncedSearch),
      communityRequest<CommunityMember[]>('/doctors'),
      communityRequest<CommunityMember>('/me'),
    ]);
    if (results[0].status === 'fulfilled') {
      setPosts(results[0].value);
      setFeedLoadFailed(false);
    } else {
      setFeedLoadFailed(true);
      setError(
        results[0].reason instanceof Error ? results[0].reason.message : 'Feed belum dapat dimuat.',
      );
    }
    if (results[1].status === 'fulfilled') setDoctors(results[1].value);
    if (results[2].status === 'fulfilled') {
      setMe(results[2].value);
      setProfileName(results[2].value.display_name);
      setProfileBio(results[2].value.bio ?? '');
      try {
        setAppointments(await communityRequest<Appointment[]>('/appointments'));
      } catch {
        /* Feed remains public. */
      }
    }
  }, [feedSort, feedTab, debouncedSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const selectSort = (sort: FeedSort) => {
    setView('for-you');
    setFeedTab('all');
    setFeedSort(sort);
  };
  const visiblePosts = posts.filter((post) => matchesCommunitySearch(post.caption, post.author.display_name, search));

  return {
    posts, setPosts, doctors, appointments, me, setMe, profileName, setProfileName, profileBio, setProfileBio,
    error, setError, feedLoadFailed, feedTab, setFeedTab, view, setView, search, setSearch, feedSort,
    compactPosts, setCompactPosts, loadFeed, load, selectSort, visiblePosts,
  };
}

export type CommunityFeedState = ReturnType<typeof useCommunityFeed>;
