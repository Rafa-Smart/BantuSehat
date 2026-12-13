'use client';

import type { ChatFollowUpQuestion } from '@/domain/entities/chat';
import { ChatFollowUpWizard, type FollowUpAnswerEntry } from '../chat-follow-up-wizard';

export interface BubbleFollowUpProps {
  questions: readonly ChatFollowUpQuestion[];
  disabled: boolean;
  onComplete?: (
    summaryText: string,
    patches: { durationDays?: number; painScale?: number },
    entries?: readonly FollowUpAnswerEntry[],
  ) => void;
}

/** Pertanyaan lanjutan bertahap pada jawaban AI terbaru. */
export function BubbleFollowUp({ questions, disabled, onComplete }: BubbleFollowUpProps) {
  return (
    <ChatFollowUpWizard
      questions={questions}
      disabled={disabled}
      onComplete={(summaryText, patches, entries) => onComplete?.(summaryText, patches, entries)}
    />
  );
}
