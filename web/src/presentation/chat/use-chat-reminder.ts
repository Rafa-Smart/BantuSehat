'use client';

import { useState } from 'react';
import type { ChatReminderDraft } from '@/domain/entities/chat';
import { reminderDraftPrefill, resolveReminderDraftDates } from '@/domain/chat/chat-reminder-draft';
import { useReminderForm } from '../reminders/use-reminder-form';
import { useReminderStore } from '../reminders/use-reminder-store';

/**
 * Popup pengingat dari chat. Memakai formulir dan penyimpanan yang sama dengan halaman Pengingat,
 * sehingga isiannya identik; draf dari chat hanya mengisi nama, jam, mulai, dan lama lebih dulu.
 */
export function useChatReminder(showToast: (message: string) => void) {
  const [isOpen, setIsOpen] = useState(false);
  const { reminders, saveRemindersToStorage } = useReminderStore();
  const form = useReminderForm({
    reminders,
    saveRemindersToStorage,
    closeModal: () => setIsOpen(false),
    showToast,
    source: 'triage_chat',
  });

  const openDraft = (draft: ChatReminderDraft) => {
    const prefill = reminderDraftPrefill(draft);
    form.prefill({
      title: prefill.title,
      times: prefill.times,
      ...resolveReminderDraftDates(prefill),
      note: 'Draf dari percakapan. Periksa nama obat, jam, tanggal mulai, dan lama sebelum menyimpan.',
    });
    setIsOpen(true);
  };

  return { form, isOpen, openDraft, close: () => setIsOpen(false) };
}

export type ChatReminder = ReturnType<typeof useChatReminder>;
