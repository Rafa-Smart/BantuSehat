'use client';

import type { ChatMessage, ChatSuggestedAction } from '@/domain/entities/chat';
import { extractMedicationTitle, mentionsMedication } from '@/domain/chat/chat-medication-hint';
import { ClinicalMarkdownText } from '@/presentation/components/clinical-markdown-text';
import type { FollowUpAnswerEntry } from './chat-follow-up-wizard';
import { ChatSuggestedActions } from './chat-suggested-actions';
import { ChatThinkingSteps } from './chat-thinking-steps';
import { BubbleEmergencyInstruction } from './chat-message-bubble/bubble-emergency-instruction';
import { BubbleFollowUp } from './chat-message-bubble/bubble-follow-up';
import { BubbleCitations } from './chat-message-bubble/bubble-citations';
import { BubbleFooter } from './chat-message-bubble/bubble-footer';
import { BubbleHeader } from './chat-message-bubble/bubble-header';
import { BubbleMedicationHint } from './chat-message-bubble/bubble-medication-hint';

export interface ChatMessageBubbleProps {
  message: ChatMessage;
  isLatestAiMessage?: boolean;
  isSending?: boolean;
  isSpeaking: boolean;
  onSpeak: (message: ChatMessage) => void;
  onStopSpeak: () => void;
  onCopy: (message: ChatMessage) => void;
  onOpenReminderSuggestion: (title: string, instructions?: string) => void;
  onOpenRadar?: (medicineName: string) => void;
  onSuggestedAction?: (action: ChatSuggestedAction) => void;
  onCompleteFollowUpWizard?: (
    summaryText: string,
    patches: { durationDays?: number; painScale?: number },
    entries?: readonly FollowUpAnswerEntry[],
  ) => void;
}

export function ChatMessageBubble({
  message,
  isLatestAiMessage = false,
  isSending = false,
  isSpeaking,
  onSpeak,
  onStopSpeak,
  onCopy,
  onOpenReminderSuggestion,
  onOpenRadar,
  onSuggestedAction,
  onCompleteFollowUpWizard,
}: ChatMessageBubbleProps) {
  const isAi = message.sender === 'ai';
  const isEmergency = message.isEmergency;
  const isError = message.isError ?? false;
  const isWelcome = message.id.startsWith('welcome-');

  // Deteksi anjuran obat untuk tombol 1-ketuk pengingat
  const lowerText = message.text.toLowerCase();
  const hasMedHint = isAi && !isError && mentionsMedication(lowerText);

  const formattedTime = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(message.timestamp);

  return (
    <div
      className={`w-full flex my-3 ${isAi ? 'justify-start' : 'justify-end'}`}
      role="article"
      aria-label={`${isAi ? 'Pesan dari Asisten BantuSehat' : 'Pesan Anda'}: ${message.text.slice(0, 50)}`}
    >
      <div
        className={`max-w-[92%] sm:max-w-[76%] rounded-[20px] p-4 transition-all shadow-[0_5px_18px_rgba(27,83,101,0.06)] ${
          isAi
            ? isEmergency
              ? 'bg-[#FFF1F2]/80 border border-[#F43F5E] rounded-bl-sm text-[#1E293B]'
              : isError
              ? 'bg-[#FFFBEB]/70 border border-[#F59E0B] rounded-bl-sm text-[#1E293B]'
              : 'bg-white border border-[#dcebf0] rounded-bl-md text-[#1E293B]'
            : 'bg-[#0b4057] border border-[#0b4057] rounded-br-md text-white shadow-[0_7px_20px_rgba(11,64,87,0.16)]'
        }`}
      >
        {isAi && (
          <BubbleHeader
            isError={isError}
            isEmergency={isEmergency}
            isWelcome={isWelcome}
            urgency={message.urgency}
          />
        )}

        {isAi && !isError && message.thinkingSteps && message.thinkingSteps.length > 0 && (
          <ChatThinkingSteps steps={message.thinkingSteps} isStreaming={false} />
        )}

        <div className="text-xs sm:text-sm leading-relaxed">
          <ClinicalMarkdownText
            content={message.text}
            className={isAi ? 'text-[#1E293B]' : 'text-white'}
          />
        </div>

        {isEmergency && message.emergencyInstruction && (
          <BubbleEmergencyInstruction instruction={message.emergencyInstruction} />
        )}

        {isAi && message.conversationPersisted === false && (
          <p className="mt-2 text-[11px] text-[#94A3B8]">
            Percakapan ini belum tersimpan; riwayat mungkin tidak tersedia setelah layar ditutup.
          </p>
        )}

        {isAi &&
          !isError &&
          isLatestAiMessage &&
          message.followUpQuestions &&
          message.followUpQuestions.length > 0 && (
            <BubbleFollowUp
              questions={message.followUpQuestions}
              disabled={isSending}
              onComplete={onCompleteFollowUpWizard}
            />
          )}

        {isAi && !isError && message.suggestedActions && message.suggestedActions.length > 0 && (
          <ChatSuggestedActions
            actions={message.suggestedActions}
            isLatestAiMessage={isLatestAiMessage}
            onSuggestedAction={onSuggestedAction}
          />
        )}

        {hasMedHint && (
          <BubbleMedicationHint
            medicationTitle={extractMedicationTitle(lowerText)}
            onOpenRadar={onOpenRadar}
            onOpenReminderSuggestion={onOpenReminderSuggestion}
          />
        )}

        {message.citations.length > 0 && <BubbleCitations citations={message.citations} />}

        <BubbleFooter
          message={message}
          isAi={isAi}
          isError={isError}
          isSpeaking={isSpeaking}
          formattedTime={formattedTime}
          onSpeak={onSpeak}
          onStopSpeak={onStopSpeak}
          onCopy={onCopy}
        />
      </div>
    </div>
  );
}
