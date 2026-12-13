'use client';

import { ChatsConversation } from './chats-conversation';
import { ChatsHero } from './chats-hero';
import { ChatsInbox } from './chats-inbox';
import { useChatsScreen } from './use-chats-screen';
import './chats-screen.css';

export function ChatsScreen({ toMemberId }: { toMemberId?: string }) {
  const chats = useChatsScreen(toMemberId);
  const { conversationOpen, error } = chats;

  return (
    <div className={`chats-page ${conversationOpen ? 'chats-page--conversation' : ''}`}>
      <ChatsHero />

      {error && <p role="alert" className="chats-alert">{error}</p>}

      <div className="chats-workspace">
        <ChatsInbox chats={chats} />
        <ChatsConversation chats={chats} />
      </div>
    </div>
  );
}
