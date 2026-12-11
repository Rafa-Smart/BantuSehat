'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import Link from 'next/link';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  communityRequest, decideDm, getCommunityMember, getDmThread, getDmThreadWith, listDmMessages,
  listDmThreads, markDmRead, sendDm, setDmBlocked, startDm,
  type CommunityMember, type DmMessage, type DmThread,
} from '@/data/community/community-api';
import { hasMoreDmMessages, mergeOlderDmMessages, mergeRefreshedDmMessages } from '@/data/community/community-feed-logic';
import { CommunityIcon } from './community-icon';
import './chats-screen.css';

const clock = (value: string) => new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
const date = (value: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value));
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ChatsScreen({ toMemberId }: { toMemberId?: string }) {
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
  const pendingSend = useRef<{ body: string; nonce: string } | null>(null);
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
        if (toMemberId && uuidPattern.test(toMemberId) && toMemberId !== viewer.user_id) {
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

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text || busy || (!selectedId && !draftPeer)) return;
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

  const active = selectedThread || threads.find((item) => item.id === selectedId) || null;
  const peer = draftPeer || active?.peer || null;
  const filtered = threads.filter((thread) =>
    (showRequests ? thread.status === 'pending' && !thread.requested_by_me : true) &&
    thread.peer.display_name.toLocaleLowerCase('id-ID').includes(search.toLocaleLowerCase('id-ID')),
  );
  const conversationOpen = Boolean(peer);
  const canSend = Boolean(draftPeer || (active?.status === 'active' && !active.blocked_by_me && !active.blocked_by_peer));

  const requestCount = threads.filter((item) => item.status === 'pending' && !item.requested_by_me).length;

  function closeConversation() {
    setSelectedId(null);
    setSelectedThread(null);
    setMessages([]);
    setDraftPeer(null);
  }

  return (
    <div className={`chats-page ${conversationOpen ? 'chats-page--conversation' : ''}`}>
      <div className="chats-hero">
        <div className="chats-hero__copy">
          <span className="chats-hero__eyebrow">KOMUNITAS BANTUSEHAT</span>
          <h1>Chats</h1>
          <p>Ruang percakapan pribadi dengan anggota komunitas.</p>
          <Link href="/komunitas" className="chats-hero__link">
            Kembali ke komunitas <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <Image
          src="/dashboard-clone/67925a58.webp"
          alt=""
          width={200}
          height={200}
          className="chats-hero__mascot"
          priority
        />
      </div>

      {error && <p role="alert" className="chats-alert">{error}</p>}

      <div className="chats-workspace">
        <aside className={`chats-inbox ${conversationOpen ? 'chats-inbox--hidden' : ''}`} aria-label="Daftar chats">
          <div className="chats-inbox__head">
            <div className="chats-inbox__title-row">
              <div>
                <p className="chats-inbox__eyebrow">PESAN PRIBADI</p>
                <h2>Percakapan</h2>
              </div>
              <span className="chats-inbox__count">{threads.length}</span>
            </div>
            <label className="chats-search">
              <CommunityIcon name="search" className="chats-search__icon" />
              <span className="sr-only">Cari percakapan</span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari nama anggota"
              />
            </label>
            <div className="chats-tabs" role="group" aria-label="Filter percakapan">
              <button type="button" onClick={() => setShowRequests(false)} aria-pressed={!showRequests}>
                Semua
              </button>
              <button type="button" onClick={() => setShowRequests(true)} aria-pressed={showRequests}>
                Permintaan {requestCount > 0 && <span className="chats-tabs__badge">{requestCount}</span>}
              </button>
            </div>
          </div>

          <div className="chats-inbox__list">
            {loading ? (
              <LoadingSkeleton variant="list" label="Memuat percakapan" />
            ) : filtered.length === 0 ? (
              <div className="chats-list-state">
                <span className="chats-list-state__icon"><CommunityIcon name="comment" /></span>
                <strong>{search ? 'Tidak ada hasil' : showRequests ? 'Belum ada permintaan' : 'Belum ada percakapan'}</strong>
                <p>{search ? 'Coba nama anggota lain.' : showRequests ? 'Permintaan chat baru akan tampil di sini.' : 'Mulai dari profil anggota di komunitas.'}</p>
                {!search && !showRequests && <Link href="/komunitas">Jelajahi komunitas <span aria-hidden="true">→</span></Link>}
              </div>
            ) : (
              filtered.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => {
                    setDraftPeer(null);
                    setSelectedThread(null);
                    setMessages([]);
                    setSelectedId(thread.id);
                    setError('');
                  }}
                  aria-current={selectedId === thread.id ? 'true' : undefined}
                  className="chats-thread"
                >
                  <span className="chats-avatar" aria-hidden="true">{thread.peer.display_name[0]?.toUpperCase()}</span>
                  <span className="chats-thread__content">
                    <span className="chats-thread__top">
                      <strong>{thread.peer.display_name}</strong>
                      {thread.last_message_at && <time>{clock(thread.last_message_at)}</time>}
                    </span>
                    <span className="chats-thread__bottom">
                      <span>
                        {thread.status === 'pending' && (thread.requested_by_me ? 'Menunggu persetujuan · ' : 'Permintaan chat · ')}
                        {thread.last_message_preview || 'Belum ada pesan'}
                      </span>
                      {thread.unread_count > 0 && <b aria-label={`${thread.unread_count} pesan belum dibaca`}>{thread.unread_count}</b>}
                    </span>
                  </span>
                </button>
              ))
            )}
            {hasMoreThreads && !showRequests && (
              <button type="button" onClick={() => void loadMoreThreads()} className="chats-load-more">
                Muat percakapan lainnya
              </button>
            )}
          </div>
        </aside>

        <section className={`chats-conversation ${conversationOpen ? 'chats-conversation--open' : ''}`} aria-label="Ruang chat">
          {!peer ? (
            <div className="chats-empty-conversation">
              <div className="chats-empty-conversation__symbol"><CommunityIcon name="comment" /></div>
              <h2>Pilih percakapan</h2>
              <p>Pilih anggota dari daftar untuk membaca dan membalas pesan.</p>
              <Link href="/komunitas">Temukan anggota komunitas <span aria-hidden="true">→</span></Link>
            </div>
          ) : (
            <>
              <header className="chats-conversation__head">
                <button type="button" onClick={closeConversation} aria-label="Kembali ke daftar chats" className="chats-back">←</button>
                <Link href={`/komunitas/anggota/${peer.user_id}`} className="chats-peer">
                  <span className="chats-avatar" aria-hidden="true">{peer.display_name[0]?.toUpperCase()}</span>
                  <span>
                    <strong>{peer.display_name}</strong>
                    <small>{peer.role === 'doctor' && peer.doctor_status === 'approved' ? 'Dokter terverifikasi' : 'Anggota komunitas'}</small>
                  </span>
                </Link>
                {active && (
                  <button type="button" onClick={() => void toggleBlock()} disabled={busy} className="chats-block">
                    {active.blocked_by_me ? 'Buka blokir' : 'Blokir'}
                  </button>
                )}
              </header>

              {active?.status === 'pending' && !active.requested_by_me && (
                <div className="chats-request">
                  <p><strong>{peer.display_name}</strong> ingin memulai chat.</p>
                  <div>
                    <button type="button" disabled={busy} onClick={() => void decide(false)}>Abaikan</button>
                    <button type="button" disabled={busy} onClick={() => void decide(true)}>Terima</button>
                  </div>
                </div>
              )}
              {active?.status === 'pending' && active.requested_by_me && (
                <p className="chats-note">Menunggu {peer.display_name} menerima permintaan chat.</p>
              )}
              {(active?.blocked_by_me || active?.blocked_by_peer) && (
                <p className="chats-note">Percakapan diblokir. Pesan baru tidak dapat dikirim.</p>
              )}

              <div className="chats-messages">
                {hasMore && <button type="button" onClick={() => void loadOlder()} className="chats-load-older">Muat pesan lama</button>}
                {draftPeer && (
                  <p className="chats-first-note">Pesan pertama akan masuk sebagai permintaan chat. Penerima dapat menerima atau mengabaikannya.</p>
                )}
                {messages.map((message, index) => {
                  const mine = message.sender_id === me?.user_id;
                  const showDate = index === 0 || (messages[index - 1] && date(messages[index - 1]!.created_at) !== date(message.created_at));
                  return (
                    <div key={message.id}>
                      {showDate && <div className="chats-date">{date(message.created_at)}</div>}
                      <div className={`chats-message-row ${mine ? 'chats-message-row--mine' : ''}`}>
                        <div className="chats-bubble">
                          <p>{message.body}</p>
                          <small>{clock(message.created_at)}{mine ? (message.read_at ? ' · Dibaca' : ' · Terkirim') : ''}</small>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottom} />
              </div>

              <form onSubmit={(event) => void submit(event)} className="chats-composer">
                <label htmlFor="dm-body" className="sr-only">Tulis pesan</label>
                <textarea
                  id="dm-body"
                  value={body}
                  onChange={(event) => {
                    setBody(event.target.value);
                    if (pendingSend.current?.body !== event.target.value.trim()) pendingSend.current = null;
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  disabled={!canSend || busy}
                  maxLength={2000}
                  rows={1}
                  placeholder={canSend ? 'Tulis pesan…' : 'Pesan tidak dapat dikirim'}
                />
                <button type="submit" disabled={!canSend || busy || !body.trim()} aria-label={busy ? 'Mengirim pesan' : 'Kirim pesan'}>
                  {busy ? 'Mengirim…' : <><span>Kirim</span><span aria-hidden="true">↗</span></>}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
