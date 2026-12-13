'use client';

import { formatCommunityClock, formatCommunityDate } from '@/domain/community/community-format';
import type { ChatsScreenState } from './use-chats-screen';

export function ChatsMessages({ chats }: { chats: ChatsScreenState }) {
  const { me, messages, hasMore, draftPeer, bottom, loadOlder } = chats;

  return (
        <div className="chats-messages">
          {hasMore && <button type="button" onClick={() => void loadOlder()} className="chats-load-older">Muat pesan lama</button>}
          {draftPeer && (
            <p className="chats-first-note">Pesan pertama akan masuk sebagai permintaan chat. Penerima dapat menerima atau mengabaikannya.</p>
          )}
          {messages.map((message, index) => {
            const mine = message.sender_id === me?.user_id;
            const showDate = index === 0 || (messages[index - 1] && formatCommunityDate(messages[index - 1]!.created_at) !== formatCommunityDate(message.created_at));
            return (
              <div key={message.id}>
                {showDate && <div className="chats-date">{formatCommunityDate(message.created_at)}</div>}
                <div className={`chats-message-row ${mine ? 'chats-message-row--mine' : ''}`}>
                  <div className="chats-bubble">
                    <p>{message.body}</p>
                    <small>{formatCommunityClock(message.created_at)}{mine ? (message.read_at ? ' · Dibaca' : ' · Terkirim') : ''}</small>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottom} />
        </div>
  );
}
