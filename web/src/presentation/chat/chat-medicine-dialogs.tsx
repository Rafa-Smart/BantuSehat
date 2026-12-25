'use client';

import type { ChatReminderDraft } from '@/domain/entities/chat';
import { AddReminderModal } from '../reminders/add-reminder-modal';
import { MedicineRecommendationPanel } from './chat-recommendation/medicine-recommendation-panel';
import type { ChatReminder } from './use-chat-reminder';
import type { useChatDialogs } from './use-chat-dialogs';

interface ChatMedicineDialogsProps {
  dialogs: ReturnType<typeof useChatDialogs>;
  reminder: ChatReminder;
}

/** Panel rekomendasi obat dan popup pengingat dari chat (formulir yang sama dengan halaman Pengingat). */
export function ChatMedicineDialogs({ dialogs, reminder }: ChatMedicineDialogsProps) {
  const openDraftFromPanel = (draft: ChatReminderDraft) => {
    dialogs.closeRecommendations();
    reminder.openDraft(draft);
  };
  return (
    <>
      {/* Panel rekomendasi obat: tanpa dosis, dengan bukti dan produk BPOM berlaku */}
      {dialogs.recommendationQuestion !== null && (
        <MedicineRecommendationPanel
          key={dialogs.recommendationQuestion}
          question={dialogs.recommendationQuestion}
          onClose={dialogs.closeRecommendations}
          onOpenReminderDraft={openDraftFromPanel}
        />
      )}

      {reminder.isOpen && <AddReminderModal form={reminder.form} onClose={reminder.close} />}
    </>
  );
}
