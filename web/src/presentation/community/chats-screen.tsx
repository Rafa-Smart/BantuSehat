'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  communityRequest, decideDm, getCommunityMember, getDmThread, getDmThreadWith, listDmMessages,
  listDmThreads, markDmRead, sendDm, setDmBlocked, startDm,
  type CommunityMember, type DmMessage, type DmThread,
} from '@/data/community/community-api';
import { CommunityIcon } from './community-icon';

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
        setMessages((current) => {
          const merged = new Map([...current, ...rows].map((message) => [message.id, message]));
          return [...merged.values()].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
        });
        if (!initialLoaded) { setHasMore(rows.length === 50); initialLoaded = true; }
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
      setMessages((current) => [...older.filter((item) => !current.some((existing) => existing.id === item.id)), ...current]);
      setHasMore(older.length === 50);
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

  return <div className="mx-auto max-w-[1180px]">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-teal-700">Komunitas BantuSehat</p><h1 className="mt-1 text-2xl font-extrabold text-navy-900">Chats</h1></div><Link href="/komunitas" className="text-sm font-semibold text-sky-700 hover:underline">Kembali ke komunitas →</Link></div>
    {error && <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</p>}
    <div className="grid min-h-[620px] overflow-hidden rounded-[26px] border border-slate-200 bg-white shadow-[0_16px_55px_rgba(20,68,82,.07)] md:h-[min(75dvh,780px)] md:grid-cols-[minmax(250px,320px)_minmax(0,1fr)]">
      <aside className={`${conversationOpen ? 'hidden md:flex' : 'flex'} min-h-[620px] flex-col border-r border-slate-200 md:min-h-0`} aria-label="Daftar chats">
        <div className="border-b border-slate-100 p-4"><label className="flex items-center gap-2 rounded-full bg-slate-100 px-4 py-2.5"><CommunityIcon name="search" className="text-slate-500" /><span className="sr-only">Cari percakapan</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari percakapan" className="w-full min-w-0 bg-transparent text-sm outline-none" /></label><div className="mt-3 flex gap-2"><button type="button" onClick={() => setShowRequests(false)} aria-pressed={!showRequests} className={`rounded-full px-3 py-1.5 text-xs font-bold ${!showRequests ? 'bg-teal-50 text-teal-800' : 'text-slate-500'}`}>Semua</button><button type="button" onClick={() => setShowRequests(true)} aria-pressed={showRequests} className={`rounded-full px-3 py-1.5 text-xs font-bold ${showRequests ? 'bg-teal-50 text-teal-800' : 'text-slate-500'}`}>Permintaan{threads.filter((item) => item.status === 'pending' && !item.requested_by_me).length > 0 ? ` (${threads.filter((item) => item.status === 'pending' && !item.requested_by_me).length})` : ''}</button></div></div>
        <div className="flex-1 overflow-y-auto p-2">{loading ? <p role="status" className="p-4 text-sm text-slate-500">Memuat chats…</p> : filtered.length === 0 ? <p className="p-5 text-center text-sm text-slate-500">{showRequests ? 'Belum ada permintaan chat.' : 'Belum ada percakapan. Buka profil anggota untuk memulai chat.'}</p> : filtered.map((thread) => <button key={thread.id} type="button" onClick={() => { setDraftPeer(null); setSelectedThread(null); setMessages([]); setSelectedId(thread.id); setError(''); }} className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left hover:bg-slate-50 ${selectedId === thread.id ? 'bg-teal-50' : ''}`}><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-100 font-bold text-navy-800">{thread.peer.display_name[0]?.toUpperCase()}</span><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><strong className="truncate text-sm text-navy-900">{thread.peer.display_name}</strong>{thread.last_message_at && <small className="shrink-0 text-[10px] text-slate-500">{clock(thread.last_message_at)}</small>}</span><span className="mt-0.5 flex items-center justify-between gap-2"><span className="truncate text-xs text-slate-500">{thread.status === 'pending' ? (thread.requested_by_me ? 'Menunggu persetujuan · ' : 'Permintaan chat · ') : ''}{thread.last_message_preview}</span>{thread.unread_count > 0 && <span className="flex min-w-5 items-center justify-center rounded-full bg-teal-700 px-1 text-[10px] font-bold text-white">{thread.unread_count}</span>}</span></span></button>)}{hasMoreThreads && !showRequests && <button type="button" onClick={() => void loadMoreThreads()} className="mt-2 w-full rounded-xl px-4 py-3 text-xs font-bold text-sky-700 hover:bg-sky-50">Muat chats lainnya</button>}</div>
      </aside>
      <section className={`${conversationOpen ? 'flex' : 'hidden md:flex'} min-h-[620px] min-w-0 flex-col md:min-h-0`} aria-label="Ruang chat">
        {!peer ? <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-slate-500"><CommunityIcon name="comment" className="h-12 w-12 text-teal-600" /><p className="mt-4 font-bold text-navy-900">Pilih percakapan</p><p className="mt-1 max-w-xs text-sm">Pesan pribadi dari Community tampil di sini.</p></div> : <>
          <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3"><button type="button" onClick={() => { setSelectedId(null); setSelectedThread(null); setMessages([]); setDraftPeer(null); }} aria-label="Kembali ke daftar chats" className="rounded-full p-2 text-slate-600 hover:bg-slate-100 md:hidden">←</button><Link href={`/komunitas/anggota/${peer.user_id}`} className="flex min-w-0 flex-1 items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 font-bold text-teal-800">{peer.display_name[0]?.toUpperCase()}</span><span className="min-w-0"><strong className="block truncate text-sm text-navy-900">{peer.display_name}</strong><small className="block text-slate-500">{peer.role === 'doctor' && peer.doctor_status === 'approved' ? 'Dokter terverifikasi' : 'Anggota komunitas'}</small></span></Link>{active && <button type="button" onClick={() => void toggleBlock()} disabled={busy} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50">{active.blocked_by_me ? 'Buka blokir' : 'Blokir'}</button>}</header>
          {active?.status === 'pending' && !active.requested_by_me && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 bg-amber-50 p-4 text-sm"><p className="font-semibold text-amber-900">{peer.display_name} ingin memulai chat.</p><div className="flex gap-2"><button type="button" disabled={busy} onClick={() => void decide(false)} className="rounded-full border border-amber-200 px-4 py-2 text-xs font-bold text-amber-900">Abaikan</button><button type="button" disabled={busy} onClick={() => void decide(true)} className="rounded-full bg-teal-800 px-4 py-2 text-xs font-bold text-white">Terima</button></div></div>}
          {active?.status === 'pending' && active.requested_by_me && <p className="border-b border-amber-100 bg-amber-50 px-4 py-2 text-xs text-amber-900">Menunggu {peer.display_name} menerima permintaan chat.</p>}
          {(active?.blocked_by_me || active?.blocked_by_peer) && <p className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs text-slate-600">Percakapan diblokir. Pesan baru tidak dapat dikirim.</p>}
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#f8fafb] p-4 sm:p-6">{hasMore && <button type="button" onClick={() => void loadOlder()} className="mx-auto block rounded-full bg-white px-4 py-2 text-xs font-bold text-sky-700 shadow-sm">Muat pesan lama</button>}{draftPeer && <div className="mx-auto max-w-sm rounded-2xl bg-white p-4 text-center text-xs leading-relaxed text-slate-600">Pesan pertama akan masuk sebagai permintaan chat. Penerima dapat menerima atau mengabaikannya.</div>}{messages.map((message, index) => <div key={message.id}>{(index === 0 || (messages[index - 1] && date(messages[index - 1]!.created_at) !== date(message.created_at))) && <div className="my-4 text-center text-[11px] font-semibold text-slate-400">{date(message.created_at)}</div>}<div className={`flex ${message.sender_id === me?.user_id ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-sm sm:max-w-[70%] ${message.sender_id === me?.user_id ? 'rounded-br-md bg-teal-700 text-white' : 'rounded-bl-md bg-white text-slate-800'}`}><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.body}</p><div className={`mt-1 text-right text-[10px] ${message.sender_id === me?.user_id ? 'text-teal-100' : 'text-slate-400'}`}>{clock(message.created_at)}{message.sender_id === me?.user_id ? (message.read_at ? ' · Dibaca' : ' · Terkirim') : ''}</div></div></div></div>)}<div ref={bottom} /></div>
          <form onSubmit={(event) => void submit(event)} className="flex items-end gap-2 border-t border-slate-100 bg-white p-3 sm:p-4"><label htmlFor="dm-body" className="sr-only">Tulis pesan</label><textarea id="dm-body" value={body} onChange={(event) => { setBody(event.target.value); if (pendingSend.current?.body !== event.target.value.trim()) pendingSend.current = null; }} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} disabled={!canSend || busy} maxLength={2000} rows={1} placeholder={canSend ? 'Tulis pesan…' : 'Pesan tidak dapat dikirim'} className="max-h-28 min-h-11 min-w-0 flex-1 resize-y rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 disabled:opacity-60" /><button type="submit" disabled={!canSend || busy || !body.trim()} className="min-h-11 rounded-full bg-teal-700 px-5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50">{busy ? 'Mengirim…' : 'Kirim'}</button></form>
        </>}
      </section>
    </div>
  </div>;
}
