'use client';

import { ChatsConversation } from './chats-conversation';
import { ChatsHero } from './chats-hero';
import { ChatsInbox } from './chats-inbox';
import { CooldownDialog } from '@/presentation/security/cooldown-dialog';
import { useChatsScreen } from './use-chats-screen';
import './chats-screen.css';

export function ChatsScreen({ toMemberId }: { toMemberId?: string }) {
  const chats = useChatsScreen(toMemberId);
  const { error } = chats;

  return (
    <div className="chats-page">
      <CooldownDialog action="Terlalu cepat mengirim pesan" waitMs={chats.cooldown.waitMs} onClose={chats.cooldown.dismiss} />
      <ChatsHero />

      {error && <p role="alert" className="chats-alert">{error}</p>}

      <div className="chats-workspace">
        <ChatsInbox chats={chats} />
        <ChatsConversation chats={chats} />
      </div>
    </div>
  );
}
