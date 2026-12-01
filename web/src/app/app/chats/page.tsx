import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { ChatsScreen } from '@/presentation/community/chats-screen';

export const metadata: Metadata = { title: 'Chats Komunitas — BantuSehat' };

export default async function ChatsPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const { to } = await searchParams;
  return <AppShell currentPath="/app/chats" title="Chats Komunitas" className="xl:!px-8"><ChatsScreen toMemberId={to} /></AppShell>;
}
