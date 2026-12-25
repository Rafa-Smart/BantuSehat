'use client';

import type { ChatResultSources } from '@/composition/chat';
import { useEffect, useRef, useState } from 'react';
import type { ChatClarificationAnswer, ChatMessage, ChatReminderDraft, ChatThinkingStep } from '@/domain/entities/chat';
import { buildErrorChatMessage, buildUserChatMessage } from '@/domain/chat/chat-send';
import type { ConductClinicalChatUseCase } from '@/domain/usecases/conduct-clinical-chat';
import { readActiveJourney, writeActiveJourney } from '@/composition/journey';
import { shouldAnimateChat } from './chat-motion';
import { ThinkingStepPacer } from './thinking-step-pacer';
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
  soapSelection?: SoapChatSelection;
  resultSources?: ChatResultSources;
  isLoadingHistory: boolean;
  setText: (text: string) => void;
  stopListening: () => void;
  openCrisisSos: () => void;
  /** Dipanggil dengan draf pertama saat jawaban AI memuat draf pengingat, agar popup langsung terbuka. */
  onReminderDraft?: (draft: ChatReminderDraft) => void;
}

/** Kirim pesan klinis: stream langkah berpikir, jawaban AI, galat, dan pemicu SOS krisis. */
export function useChatSend({
  useCase,
  conversation,
  soapSelection,
  resultSources,
  isLoadingHistory,
  setText,
  stopListening,
  openCrisisSos,
  onReminderDraft,
}: UseChatSendParams) {
  const { messages, setMessages, consultationId, setConsultationId, painScale, durationDays } = conversation;
  const [includeProfile] = useScanProfilePreference();
  const [isLoading, setIsLoading] = useState(false);
  const [activeThinkingSteps, setActiveThinkingSteps] = useState<ChatThinkingStep[]>([]);
  // Id jawaban yang sedang ditampilkan bertahap; null bila tidak ada.
  const [revealingMessageId, setRevealingMessageId] = useState<string | null>(null);
  const lastCrisisAutoTriggerRef = useRef<number>(0);
  const pendingReminderDraftRef = useRef<ChatReminderDraft | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToBottomInstant = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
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

    setRevealingMessageId(aiReply.id);
    setMessages((prev) => [...prev, aiReply]);
    // Popup pengingat dibuka setelah teks jawaban selesai tampil, bukan menutupinya.
    pendingReminderDraftRef.current = aiReply.reminderDrafts?.[0] ?? null;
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
        : painScale;
    const effectiveDurationDays =
      overrideDurationDays !== undefined
        ? overrideDurationDays
        : durationDays;

    const userMessage = buildUserChatMessage({
      messageCount: messages.length,
      text: trimmed,
      consultationId,
      timestamp: new Date(),
    });

    setMessages((prev) => [...prev, userMessage]);
    setText('');
    setIsLoading(true);
    const pacer = new ThinkingStepPacer(setActiveThinkingSteps, { instant: !shouldAnimateChat() });
    pacer.push(INITIAL_THINKING_STEP);
    setTimeout(scrollToBottom, 50);

    try {
      const aiReply = await useCase.execute({
        message: trimmed,
        consultationId,
        painScale: effectivePainScale ?? undefined,
        durationDays: effectiveDurationDays ?? undefined,
        soapGroupIds: soapSelection?.groupIds,
        soapRecordIds: soapSelection?.recordIds,
        resultSources,
        mode: options?.mode,
        deepenRound: options?.deepenRound,
        clarificationAnswers: options?.clarificationAnswers,
        includeProfile,
        onThinkingStep: (step) => pacer.push(step),
      });
      // Semua langkah sempat terlihat (loading lalu centang) sebelum jawaban muncul.
      if (pacer.isBusy()) await pacer.drain();
      applyAiReply(aiReply);
    } catch (err) {
      pacer.cancel();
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

  return {
    isLoading,
    activeThinkingSteps,
    messagesEndRef,
    sendClinicalQuery,
    revealingMessageId,
    finishReveal: () => {
      setRevealingMessageId(null);
      const draft = pendingReminderDraftRef.current;
      pendingReminderDraftRef.current = null;
      if (draft) onReminderDraft?.(draft);
    },
    followReveal: scrollToBottomInstant,
  };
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
