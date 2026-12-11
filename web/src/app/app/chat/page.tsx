import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import type { Metadata } from 'next';
import { ChatRepositoryImpl } from '@/data/chat/chat-repository-impl';
import { ChatScreen } from '@/presentation/chat/chat-screen';
import { AppShell } from '@/presentation/shell/app-shell';

export const metadata: Metadata = {
  title: 'Chat AI Klinis — BantuSehat (MediCore AI)',
  description:
    'Wawancara klinis berbasis RAG KMK No. 1186/2022 dengan sitasi transparan dan fitur suara.',
};

import { Suspense } from 'react';

export default async function ChatPage() {
  const repository = new ChatRepositoryImpl();
  let initialHistory = null;
  try {
    initialHistory = await repository.loadLatestHistory();
  } catch {
    // Graceful offline fallback: history will be null, showing welcome greeting
  }

  return (
    <AppShell currentPath="/app/chat">
      <Suspense fallback={<LoadingSkeleton variant="page" label="Memuat konsultasi dokter AI" />}>
        <ChatScreen initialHistory={initialHistory} />
      </Suspense>
    </AppShell>
  );
}
