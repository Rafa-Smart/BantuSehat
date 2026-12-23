'use client';

import { useState } from 'react';
import type { ChatReminderDraft } from '@/domain/entities/chat';
import { reminderDraftPrefill } from '@/domain/chat/chat-reminder-draft';

export interface ReminderPopupState {
  title: string;
  times: string[];
}

/** Keadaan dialog dan panel: parameter klinis, popup pengingat dari draf, dan konfirmasi konsultasi baru. */
export function useChatDialogs() {
  const [isParametersOpen, setIsParametersOpen] = useState(false);
  const [reminderPopup, setReminderPopup] = useState<ReminderPopupState>({ title: '', times: [] });
  // Kunci berubah setiap popup dibuka, sehingga isian selalu mulai dari draf yang dipilih.
  const [reminderKey, setReminderKey] = useState(0);
  const [isReminderOpen, setIsReminderOpen] = useState(false);
  const [isNewConsultationConfirmOpen, setIsNewConsultationConfirmOpen] = useState(false);
  const [isCrisisSosOpen, setIsCrisisSosOpen] = useState(false);
  // Pertanyaan yang memicu rekomendasi obat; null berarti panel tertutup.
  const [recommendationQuestion, setRecommendationQuestion] = useState<string | null>(null);

  const openReminderDraft = (draft: ChatReminderDraft) => {
    setReminderPopup(reminderDraftPrefill(draft));
    setReminderKey((key) => key + 1);
    setIsReminderOpen(true);
  };

  return {
    isParametersOpen,
    setIsParametersOpen,
    reminderPopup,
    reminderKey,
    isReminderOpen,
    setIsReminderOpen,
    isNewConsultationConfirmOpen,
    setIsNewConsultationConfirmOpen,
    isCrisisSosOpen,
    setIsCrisisSosOpen,
    openReminderDraft,
    recommendationQuestion,
    openRecommendations: (question: string) => setRecommendationQuestion(question),
    closeRecommendations: () => setRecommendationQuestion(null),
  };
}
