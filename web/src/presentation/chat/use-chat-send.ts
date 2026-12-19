'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChatClarificationAnswer, ChatMessage, ChatThinkingStep } from '@/domain/entities/chat';
import { buildErrorChatMessage, buildUserChatMessage } from '@/domain/chat/chat-send';
import type { ChatScreeningContext } from '@/domain/entities/clinical-journey';
import type { ConductClinicalChatUseCase } from '@/domain/usecases/conduct-clinical-chat';
import { readActiveJourney, writeActiveJourney } from '@/composition/journey';
import { useScanProfilePreference } from '@/presentation/scanner/use-scan-profile-preference';
import type { ChatConversation } from './use-chat-conversation';
import type { SoapChatSelection } from '@/domain/soap/soap-chat-selection';

export interface ChatSendOptions {
  mode?: 'standard' | 'deepen';
  deepenRound?: number;
  clarificationAnswers?: readonly ChatClarificationAnswer[];
}

export type SendClinicalQuery = (
  rawMessage: string,
  overridePainScale?: number | null,
  overrideDurationDays?: number | null,
  options?: ChatSendOptions,
) => Promise<void>;

const INITIAL_THINKING_STEP: ChatThinkingStep = {
  id: 'context',
  label: 'Membaca konteks keluhan & hasil skrining',
  status: 'active',
  detail: 'Menyiapkan data klinis agar tidak mengulang pertanyaan.',
};

const CRISIS_AUTO_TRIGGER_INTERVAL_MS = 15 * 60 * 1000;

interface UseChatSendParams {
  useCase: ConductClinicalChatUseCase;
  conversation: ChatConversation;
  activeScreeningContext: ChatScreeningContext | undefined;
  soapRecordId: string | undefined;
  soapSelection?: SoapChatSelection;
  isLoadingHistory: boolean;
  setText: (text: string) => void;
  stopListening: () => void;
  openCrisisSos: () => void;
}

/** Kirim pesan klinis: stream langkah berpikir, jawaban AI, galat, dan pemicu SOS krisis. */
export function useChatSend({
  useCase,
  conversation,
  activeScreeningContext,
  soapRecordId,
  soapSelection,
  isLoadingHistory,
  setText,
  stopListening,
  openCrisisSos,
}: UseChatSendParams) {
  const { messages, setMessages, consultationId, setConsultationId, painScale, durationDays } = conversation;
  const [includeProfile] = useScanProfilePreference();
  const [isLoading, setIsLoading] = useState(false);
  const [activeThinkingSteps, setActiveThinkingSteps] = useState<ChatThinkingStep[]>([]);
  const lastCrisisAutoTriggerRef = useRef<number>(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const upsertThinkingStep = (step: ChatThinkingStep) => {
    setActiveThinkingSteps((prev) => {
      const idx = prev.findIndex((item) => item.id === step.id);
      if (idx === -1) return [...prev, step];
      const next = [...prev];
      next[idx] = step;
      return next;
    });
  };

  const applyAiReply = (aiReply: ChatMessage) => {
    if (aiReply.consultationId) {
      setConsultationId(aiReply.consultationId);
      const currentJourney = readActiveJourney();
      if (currentJourney && currentJourney.chatConsultationId !== aiReply.consultationId) {
        writeActiveJourney({
          ...currentJourney,
          chatConsultationId: aiReply.consultationId,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    if (aiReply.isEmergency || aiReply.urgency === 'red') {
      conversation.setHasEmergency(true);
      if (aiReply.emergencyInstruction) {
        conversation.setEmergencyInstruction(aiReply.emergencyInstruction);
      }
    }
    if (aiReply.crisisDetected) {
      const now = Date.now();
      if (now - lastCrisisAutoTriggerRef.current >= CRISIS_AUTO_TRIGGER_INTERVAL_MS) {
        lastCrisisAutoTriggerRef.current = now;
        openCrisisSos();
      }
    }

    setMessages((prev) => [...prev, aiReply]);
  };

  const sendClinicalQuery: SendClinicalQuery = async (
    rawMessage,
    overridePainScale,
    overrideDurationDays,
    options,
  ) => {
    const trimmed = rawMessage.trim();
    if (!trimmed || isLoading || isLoadingHistory) return;

    stopListening();

    const effectivePainScale =
      overridePainScale !== undefined
        ? overridePainScale
        : (painScale ?? activeScreeningContext?.knownPainScale ?? null);
    const effectiveDurationDays =
      overrideDurationDays !== undefined
        ? overrideDurationDays
        : (durationDays ?? activeScreeningContext?.knownDurationDays ?? null);

    const userMessage = buildUserChatMessage({
      messageCount: messages.length,
      text: trimmed,
      consultationId,
      timestamp: new Date(),
    });

    setMessages((prev) => [...prev, userMessage]);
    setText('');
    setIsLoading(true);
    setActiveThinkingSteps([INITIAL_THINKING_STEP]);
    setTimeout(scrollToBottom, 50);

    try {
      const aiReply = await useCase.execute({
        message: trimmed,
        consultationId,
        painScale: effectivePainScale ?? undefined,
        durationDays: effectiveDurationDays ?? undefined,
        screeningContext: activeScreeningContext,
        soapRecordId,
        soapGroupIds: soapSelection?.groupIds,
        soapRecordIds: soapSelection?.recordIds,
        mode: options?.mode,
        deepenRound: options?.deepenRound,
        clarificationAnswers: options?.clarificationAnswers,
        includeProfile,
        onThinkingStep: upsertThinkingStep,
      });
      applyAiReply(aiReply);
    } catch (err) {
      const errorMessage = buildErrorChatMessage({
        messageCount: messages.length,
        err,
        consultationId,
        timestamp: new Date(),
      });
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      setActiveThinkingSteps([]);
      setTimeout(scrollToBottom, 100);
    }
  };

  return { isLoading, activeThinkingSteps, messagesEndRef, sendClinicalQuery };
}

/** Kirim otomatis sekali untuk URL handoff skrining (`?prefill=...&send=1`). */
export function useChatAutoSend(
  prefill: string | null | undefined,
  shouldSendPrefill: boolean,
  sendClinicalQuery: SendClinicalQuery,
) {
  const autoSendHandled = useRef(false);

  useEffect(() => {
    if (!shouldSendPrefill || !prefill || autoSendHandled.current) return;
    autoSendHandled.current = true;
    void sendClinicalQuery(prefill);
    // Sending is intentionally one-shot for this screening handoff URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill, shouldSendPrefill]);
}
