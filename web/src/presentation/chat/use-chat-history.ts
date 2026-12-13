'use client';

import { useState } from 'react';
import type { ChatConversationHistory, ChatConversationSummary } from '@/domain/entities/chat';
import type { ConductClinicalChatUseCase } from '@/domain/usecases/conduct-clinical-chat';

/** Riwayat dimuat secara lazy HANYA saat pengguna menekan tombol Riwayat. */
export function useChatHistory(
  useCase: ConductClinicalChatUseCase,
  applyHistory: (history: ChatConversationHistory) => void,
) {
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<ChatConversationSummary[]>([]);

  const loadConversationList = async () => {
    setIsHistoryOpen(true);
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const list = await useCase.listConversations();
      setConversationHistory(list);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Riwayat percakapan belum dapat dimuat.');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const openConversation = async (id: string) => {
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const history = await useCase.loadConversationById(id);
      if (!history) throw new Error('Percakapan ini tidak memiliki pesan tersimpan.');
      applyHistory(history);
      setIsHistoryOpen(false);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Percakapan ini tidak dapat dimuat.');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  return {
    isLoadingHistory,
    historyError,
    isHistoryOpen,
    setIsHistoryOpen,
    conversationHistory,
    loadConversationList,
    openConversation,
  };
}
