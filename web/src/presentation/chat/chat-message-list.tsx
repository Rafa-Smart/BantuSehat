'use client';

import type { RefObject } from 'react';
import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import { canRecommendMedicine } from '@/domain/chat/chat-recommendation-eligibility';
import type { ChatMessage, ChatReminderDraft, ChatSuggestedAction, ChatThinkingStep } from '@/domain/entities/chat';
import type { ClinicalJourney } from '@/domain/entities/clinical-journey';
import { AlertTriangleIcon } from '@/presentation/components/icons';
import { ChatJourneyAttachBar } from './chat-journey-attach-bar';
import { ChatMessageBubble } from './chat-message-bubble';
import type { FollowUpAnswerEntry } from './chat-follow-up-wizard';
import { ChatThinkingSteps } from './chat-thinking-steps';
import { ClinicalScopeBanner } from './clinical-scope-banner';
import { RedFlagEmergencyNotice } from './red-flag-emergency-notice';
import { StarterPrompts } from './starter-prompts';

export interface ChatMessageListProps {
  messages: ChatMessage[];
  isLoading: boolean;
  isLoadingHistory: boolean;
  isHistoryOpen: boolean;
  historyError: string | null;
  hasEmergency: boolean;
  emergencyInstruction: string | undefined;
  activeJourney: ClinicalJourney | null;
  prefill: string | null | undefined;
  text: string;
  activeThinkingSteps: ChatThinkingStep[];
  speakingMessageId: string | null;
  messagesEndRef: RefObject<HTMLDivElement | null>;
  onRetryHistory: () => void;
  onAttachJourney: (promptText: string) => void;
  onSelectStarterPrompt: (prompt: string) => void;
  onSpeak: (message: ChatMessage) => void;
  onStopSpeak: () => void;
  onCopy: (message: ChatMessage) => void;
  onOpenReminderDraft: (draft: ChatReminderDraft) => void;
  recommendationsEnabled: boolean;
  onOpenRecommendations: (question: string) => void;
  onSuggestedAction: (action: ChatSuggestedAction) => void;
  onCompleteFollowUpWizard: (
    summaryText: string,
    patches: { durationDays?: number; painScale?: number },
    entries?: readonly FollowUpAnswerEntry[],
  ) => void;
}

export function ChatMessageList({
  messages,
  isLoading,
  isLoadingHistory,
  isHistoryOpen,
  historyError,
  hasEmergency,
  emergencyInstruction,
  activeJourney,
  prefill,
  text,
  activeThinkingSteps,
  speakingMessageId,
  messagesEndRef,
  onRetryHistory,
  onAttachJourney,
  onSelectStarterPrompt,
  onSpeak,
  onStopSpeak,
  onCopy,
  onOpenReminderDraft,
  recommendationsEnabled,
  onOpenRecommendations,
  onSuggestedAction,
  onCompleteFollowUpWizard,
}: ChatMessageListProps) {
  const latestAiMessageId = messages.findLast((m) => m.sender === 'ai' && !m.isError)?.id;

  return (
    <div className="chat-timeline min-h-0 min-w-0 flex-1 overflow-y-auto space-y-2">
      <ClinicalScopeBanner />

      {/* Loading Riwayat */}
      {isLoadingHistory && !isHistoryOpen && (
        <LoadingSkeleton variant="list" count={2} label="Memuat riwayat percakapan" />
      )}

      {/* Error Riwayat */}
      {historyError && !isHistoryOpen && (
        <div className="w-full flex items-center justify-between p-3 rounded-xl bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#92400E]">
          <div className="flex items-center gap-2">
            <AlertTriangleIcon size={18} className="text-[#D97706] shrink-0" />
            <span>{historyError}</span>
          </div>
          <button
            type="button"
            onClick={onRetryHistory}
            className="font-bold underline hover:text-[#B45309] cursor-pointer"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Banner Kedaruratan Red-Flag */}
      {hasEmergency && (
        <RedFlagEmergencyNotice instruction={emergencyInstruction} />
      )}

      {/* Lampirkan Ringkasan Perjalanan Aktif (Fase 2) */}
      {activeJourney &&
        (activeJourney.screening || activeJourney.scans.length > 0) &&
        !prefill &&
        text.trim().length === 0 && (
          <ChatJourneyAttachBar
            journey={activeJourney}
            onAttach={onAttachJourney}
          />
        )}

      {/* Contoh Pertanyaan jika baru ada pesan selamat datang */}
      {messages.length === 1 && !isLoadingHistory && (
        <StarterPrompts onSelectPrompt={onSelectStarterPrompt} />
      )}

      {/* Daftar Gelembung Pesan */}
      {messages.map((msg, index) => {
        const question = messages.slice(0, index).findLast((m) => m.sender === 'user')?.text ?? '';
        const canRecommend = question.trim().length >= 3 && canRecommendMedicine(msg, recommendationsEnabled);
        return (
        <ChatMessageBubble
          key={msg.id}
          message={msg}
          isLatestAiMessage={msg.id === latestAiMessageId}
          isSending={isLoading}
          isSpeaking={speakingMessageId === msg.id}
          onSpeak={onSpeak}
          onStopSpeak={onStopSpeak}
          onCopy={onCopy}
          onOpenReminderDraft={onOpenReminderDraft}
          onRecommend={canRecommend ? () => onOpenRecommendations(question) : undefined}
          onSuggestedAction={onSuggestedAction}
          onCompleteFollowUpWizard={onCompleteFollowUpWizard}
        />
        );
      })}

      {/* Progres Tahapan Berpikir AI (ala aplikasi chat modern, bisa di-expand) */}
      {isLoading && (
        <div className="flex justify-start my-2">
          <div className="w-full max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-bl-sm bg-white border border-[#BAE6FD] p-3.5 shadow-xs">
            <ChatThinkingSteps steps={activeThinkingSteps} isStreaming={true} />
            <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
              <BusySkeleton />
              <span>Menyusun panduan klinis yang aman untuk Anda…</span>
            </div>
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
