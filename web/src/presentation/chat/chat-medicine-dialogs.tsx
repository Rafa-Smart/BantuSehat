'use client';

import { MedicineRecommendationPanel } from './chat-recommendation/medicine-recommendation-panel';
import { ReminderSuggestionDialog, type ReminderData } from './reminder-suggestion-dialog';
import type { useChatDialogs } from './use-chat-dialogs';

interface ChatMedicineDialogsProps {
  dialogs: ReturnType<typeof useChatDialogs>;
  onSaveReminder: (data: ReminderData) => void;
}

/** Panel rekomendasi obat dan popup pengingat dari chat. */
export function ChatMedicineDialogs({ dialogs, onSaveReminder }: ChatMedicineDialogsProps) {
  return (
    <>
      {/* Panel rekomendasi obat: tanpa dosis, dengan bukti dan produk BPOM berlaku */}
      {dialogs.recommendationQuestion !== null && (
        <MedicineRecommendationPanel
          key={dialogs.recommendationQuestion}
          question={dialogs.recommendationQuestion}
          onClose={dialogs.closeRecommendations}
          onOpenReminderDraft={(draft) => {
            dialogs.closeRecommendations();
            dialogs.openReminderDraft(draft);
          }}
        />
      )}

      {/* Popup pengingat dari draf chat: nama dan jam diperiksa pengguna sebelum disimpan */}
      <ReminderSuggestionDialog
        key={dialogs.reminderKey}
        isOpen={dialogs.isReminderOpen}
        title={dialogs.reminderPopup.title}
        initialTimes={dialogs.reminderPopup.times}
        onClose={() => dialogs.setIsReminderOpen(false)}
        onSave={onSaveReminder}
      />
    </>
  );
}
