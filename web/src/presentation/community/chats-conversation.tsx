'use client';

import Link from 'next/link';
import { CommunityIcon } from './community-icon';
import { ChatsComposer } from './chats-composer';
import { ChatsConversationHead } from './chats-conversation-head';
import { ChatsMessages } from './chats-messages';
import type { ChatsScreenState } from './use-chats-screen';

export function ChatsConversation({ chats }: { chats: ChatsScreenState }) {
  const { peer, conversationOpen } = chats;

  return (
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
            <ChatsConversationHead chats={chats} />
            <ChatsMessages chats={chats} />
            <ChatsComposer chats={chats} />
          </>
        )}
      </section>
  );
}
