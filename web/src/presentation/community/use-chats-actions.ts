'use client';

import { useRef, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import {
  decideDm, listDmMessages, listDmThreads, sendDm, setDmBlocked, startDm, getDmThread,
  type CommunityMember, type DmMessage, type DmThread,
} from '@/composition/community';
import { ACTION_COOLDOWN } from '@/domain/security/escalating-cooldown';
import { useCooldownGuard } from '@/presentation/security/use-cooldown-guard';
import { hasMoreDmMessages, mergeOlderDmMessages } from '@/domain/community/community-feed-logic';

type Setter<T> = Dispatch<SetStateAction<T>>;

export interface ChatsActionContext {
  body: string;
  busy: boolean;
  selectedId: string | null;
  selectedThread: DmThread | null;
  draftPeer: CommunityMember | null;
  messages: DmMessage[];
  threads: DmThread[];
  setBody: Setter<string>;
  setBusy: Setter<boolean>;
  setError: Setter<string>;
  setSelectedId: Setter<string | null>;
  setSelectedThread: Setter<DmThread | null>;
  setDraftPeer: Setter<CommunityMember | null>;
  setMessages: Setter<DmMessage[]>;
  setThreads: Setter<DmThread[]>;
  setHasMore: Setter<boolean>;
  setHasMoreThreads: Setter<boolean>;
  refreshInbox: () => Promise<DmThread[]>;
}

export function useChatsActions(ctx: ChatsActionContext) {
  const {
    body, busy, selectedId, selectedThread, draftPeer, messages, threads,
    setBody, setBusy, setError, setSelectedId, setSelectedThread, setDraftPeer, setMessages, setThreads,
    setHasMore, setHasMoreThreads, refreshInbox,
  } = ctx;
  const cooldown = useCooldownGuard('dm-send', ACTION_COOLDOWN, false);
  const pendingSend = useRef<{ body: string; nonce: string } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text || busy || (!selectedId && !draftPeer)) return;
    if (!cooldown.guard()) return;
    setBusy(true);
    setError('');
    const attempt = pendingSend.current?.body === text ? pendingSend.current : { body: text, nonce: crypto.randomUUID() };
    pendingSend.current = attempt;
    try {
      if (draftPeer && !selectedId) {
        const thread = await startDm(draftPeer.user_id, text, attempt.nonce);
        setSelectedThread(thread);
        setSelectedId(thread.id);
        setDraftPeer(null);
        setMessages(await listDmMessages(thread.id));
      } else if (selectedId) {
        const sent = await sendDm(selectedId, text, attempt.nonce);
        setMessages((current) => current.some((item) => item.id === sent.id) ? current : [...current, sent]);
      }
      setBody('');
      pendingSend.current = null;
      await refreshInbox();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Pesan gagal dikirim. Coba lagi.');
    } finally { setBusy(false); }
  }

  async function decide(accept: boolean) {
    if (!selectedId) return;
    setBusy(true);
    try {
      const next = await decideDm(selectedId, accept);
      if (accept) setSelectedThread(next);
      else { setSelectedId(null); setSelectedThread(null); }
      await refreshInbox();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Permintaan gagal diubah.'); }
    finally { setBusy(false); }
  }

  async function toggleBlock() {
    if (!selectedThread) return;
    setBusy(true);
    try {
      await setDmBlocked(selectedThread.peer.user_id, !selectedThread.blocked_by_me);
      setSelectedThread(await getDmThread(selectedThread.id));
      await refreshInbox();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Status blokir gagal diubah.'); }
    finally { setBusy(false); }
  }

  async function loadOlder() {
    if (!selectedId || !messages[0]) return;
    try {
      const older = await listDmMessages(selectedId, messages[0].created_at);
      setMessages((current) => mergeOlderDmMessages(older, current));
      setHasMore(hasMoreDmMessages(older.length));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Pesan lama gagal dimuat.'); }
  }

  async function loadMoreThreads() {
    try {
      const next = await listDmThreads(threads.length);
      setThreads((current) => [...current, ...next.filter((item) => !current.some((existing) => existing.id === item.id))]);
      setHasMoreThreads(next.length === 50);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Daftar chats berikutnya gagal dimuat.'); }
  }

  function closeConversation() {
    setSelectedId(null);
    setSelectedThread(null);
    setMessages([]);
    setDraftPeer(null);
  }

  function changeBody(value: string) {
    setBody(value);
    if (pendingSend.current?.body !== value.trim()) pendingSend.current = null;
  }

  return { cooldown, submit, decide, toggleBlock, loadOlder, loadMoreThreads, closeConversation, changeBody };
}
