'use client';

import Link from 'next/link';
import { formatCommunityClock } from '@/domain/community/community-format';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { CommunityAvatar } from './community-avatar';
import { CommunityIcon } from './community-icon';
import type { ChatsScreenState } from './use-chats-screen';

export function ChatsInbox({ chats }: { chats: ChatsScreenState }) {
  const {
    threads, filtered, loading, search, setSearch, showRequests, setShowRequests, requestCount, hasMoreThreads,
    selectedId, conversationOpen, loadMoreThreads, setDraftPeer, setSelectedThread, setMessages, setSelectedId, setError,
  } = chats;

  return (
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
            <CommunityAvatar name={thread.peer.display_name} avatarUrl={thread.peer.avatar_url} className="chats-avatar" />
            <span className="chats-thread__content">
              <span className="chats-thread__top">
                <strong>{thread.peer.display_name}</strong>
                {thread.last_message_at && <time>{formatCommunityClock(thread.last_message_at)}</time>}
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
  );
}
