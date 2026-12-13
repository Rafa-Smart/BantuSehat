'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  communityRequest, getCommunityMember, getDmThread, getDmThreadWith, listDmMessages,
  listDmThreads, markDmRead,
  type CommunityMember, type DmMessage, type DmThread,
} from '@/composition/community';
import { hasMoreDmMessages, mergeRefreshedDmMessages } from '@/domain/community/community-feed-logic';
import { canSendToThread, countDmRequests, filterDmThreads, isMemberUuid } from '@/domain/community/dm-threads';
import { useChatsActions } from './use-chats-actions';

export function useChatsScreen(toMemberId: string | undefined) {
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [threads, setThreads] = useState<DmThread[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedThread, setSelectedThread] = useState<DmThread | null>(null);
  const [draftPeer, setDraftPeer] = useState<CommunityMember | null>(null);
  const [messages, setMessages] = useState<DmMessage[]>([]);
  const [body, setBody] = useState('');
  const [search, setSearch] = useState('');
  const [showRequests, setShowRequests] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [hasMoreThreads, setHasMoreThreads] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const bottom = useRef<HTMLDivElement | null>(null);

  const refreshInbox = useCallback(async () => {
    const rows = await listDmThreads();
    setThreads((current) => current.length <= 50 ? rows : [
      ...rows,
      ...current.filter((item) => !rows.some((fresh) => fresh.id === item.id) && item.status !== 'declined'),
    ]);
    return rows;
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([communityRequest<CommunityMember>('/me'), listDmThreads()])
      .then(async ([viewer, rows]) => {
        if (cancelled) return;
        setMe(viewer);
        setThreads(rows);
        setHasMoreThreads(rows.length === 50);
        if (toMemberId && isMemberUuid(toMemberId) && toMemberId !== viewer.user_id) {
          const existing = await getDmThreadWith(toMemberId);
          if (existing.thread) { setSelectedThread(existing.thread); setSelectedId(existing.thread.id); }
          else setDraftPeer(await getCommunityMember(toMemberId));
        }
      })
      .catch((cause) => { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Chats gagal dimuat.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [toMemberId]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshInbox().catch(() => {});
    }, 8000);
    return () => window.clearInterval(interval);
  }, [refreshInbox]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    let initialLoaded = false;
    const refresh = async () => {
      try {
        const [thread, rows] = await Promise.all([getDmThread(selectedId), listDmMessages(selectedId)]);
        if (cancelled) return;
        setSelectedThread(thread);
        setMessages((current) => mergeRefreshedDmMessages(current, rows));
        if (!initialLoaded) { setHasMore(hasMoreDmMessages(rows.length)); initialLoaded = true; }
        if (thread.unread_count > 0) {
          await markDmRead(selectedId);
          if (!cancelled) void refreshInbox().catch(() => {});
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Percakapan gagal dimuat.');
      }
    };
    void refresh();
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 3000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [selectedId, refreshInbox]);

  const lastMessageId = messages.at(-1)?.id;
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [lastMessageId, selectedId]);

  const actions = useChatsActions({
    body, busy, selectedId, selectedThread, draftPeer, messages, threads,
    setBody, setBusy, setError, setSelectedId, setSelectedThread, setDraftPeer, setMessages, setThreads,
    setHasMore, setHasMoreThreads, refreshInbox,
  });

  const active = selectedThread || threads.find((item) => item.id === selectedId) || null;
  const peer = draftPeer || active?.peer || null;
  const filtered = filterDmThreads(threads, showRequests, search);
  const conversationOpen = Boolean(peer);
  const canSend = canSendToThread(Boolean(draftPeer), active);
  const requestCount = countDmRequests(threads);

  return {
    me, threads, selectedId, selectedThread, draftPeer, messages, body, search, setSearch, showRequests,
    setShowRequests, hasMore, hasMoreThreads, busy, loading, error, setError, bottom,
    setSelectedId, setSelectedThread, setDraftPeer, setMessages,
    ...actions, active, peer, filtered, conversationOpen, canSend, requestCount,
  };
}

export type ChatsScreenState = ReturnType<typeof useChatsScreen>;
