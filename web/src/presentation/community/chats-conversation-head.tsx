'use client';

import Link from 'next/link';
import { CommunityAvatar } from './community-avatar';
import type { ChatsScreenState } from './use-chats-screen';

export function ChatsConversationHead({ chats }: { chats: ChatsScreenState }) {
  const { peer, active, busy, closeConversation, toggleBlock, decide } = chats;
  if (!peer) return null;

  return (
    <>
            <header className="chats-conversation__head">
              <button type="button" onClick={closeConversation} aria-label="Kembali ke daftar chats" className="chats-back">←</button>
              <Link href={`/komunitas/anggota/${peer.user_id}`} className="chats-peer">
                <CommunityAvatar name={peer.display_name} avatarUrl={peer.avatar_url} className="chats-avatar" />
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
    </>
  );
}
