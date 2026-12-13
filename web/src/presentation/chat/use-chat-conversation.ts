'use client';

import { useState } from 'react';
import type { ChatConversationHistory, ChatMessage } from '@/domain/entities/chat';
import { createWelcomeChatMessage } from '@/domain/entities/chat';

/** Keadaan percakapan: pesan, id konsultasi, status darurat, dan parameter klinis. */
export function useChatConversation(initialHistory: ChatConversationHistory | null | undefined) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (initialHistory && initialHistory.messages.length > 0) {
      return initialHistory.messages;
    }
    return [createWelcomeChatMessage()];
  });

  const [consultationId, setConsultationId] = useState<string | undefined>(
    initialHistory?.consultationId,
  );
  const [hasEmergency, setHasEmergency] = useState<boolean>(
    Boolean(initialHistory?.isEmergency || initialHistory?.urgency === 'red'),
  );
  const [emergencyInstruction, setEmergencyInstruction] = useState<string | undefined>(
    initialHistory?.emergencyInstruction,
  );
  const [painScale, setPainScale] = useState<number | null>(null);
  const [durationDays, setDurationDays] = useState<number | null>(null);

  const applyHistory = (history: ChatConversationHistory) => {
    setMessages(history.messages);
    setConsultationId(history.consultationId);
    setHasEmergency(history.isEmergency || history.urgency === 'red');
    setEmergencyInstruction(history.emergencyInstruction);
  };

  return {
    messages,
    setMessages,
    consultationId,
    setConsultationId,
    hasEmergency,
    setHasEmergency,
    emergencyInstruction,
    setEmergencyInstruction,
    painScale,
    setPainScale,
    durationDays,
    setDurationDays,
    applyHistory,
  };
}

export type ChatConversation = ReturnType<typeof useChatConversation>;
