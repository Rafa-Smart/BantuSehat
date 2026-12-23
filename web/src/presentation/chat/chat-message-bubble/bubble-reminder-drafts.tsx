'use client';

import type { ChatReminderDraft } from '@/domain/entities/chat';
import {
  describeReminderDraftIssues,
  reminderDraftTimesLabel,
  reminderDraftTitle,
} from '@/domain/chat/chat-reminder-draft';
import { AlarmIcon } from '@/presentation/components/icons';

export interface BubbleReminderDraftsProps {
  drafts: readonly ChatReminderDraft[];
  onOpenDraft: (draft: ChatReminderDraft) => void;
}

/** Draf pengingat dari chat. Belum tersimpan: pengguna memeriksa nama dan jam di popup sebelum menyimpan. */
export function BubbleReminderDrafts({ drafts, onOpenDraft }: BubbleReminderDraftsProps) {
  if (drafts.length === 0) return null;
  return (
    <section aria-label="Draf pengingat obat" className="mt-3 flex flex-col gap-2">
      {drafts.map((draft) => (
        <div key={draft.name} className="rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-3">
          <p className="text-xs font-bold text-[#0F172A]">{reminderDraftTitle(draft)}</p>
          <p className="text-[11px] text-[#334155]">{`Jam minum: ${reminderDraftTimesLabel(draft)}`}</p>
          {describeReminderDraftIssues(draft).map((issue) => (
            <p key={issue} className="text-[11px] text-[#B45309]">{issue}</p>
          ))}
          <button
            type="button"
            onClick={() => onOpenDraft(draft)}
            className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-3 py-1.5 text-xs font-bold text-white transition-all hover:bg-[#1E293B] active:scale-[0.98] cursor-pointer"
          >
            <AlarmIcon size={14} />
            <span>Periksa &amp; simpan pengingat</span>
          </button>
        </div>
      ))}
      <p className="text-[10px] text-[#64748B]">
        Draf ini belum tersimpan. Anda memeriksa nama obat dan jam minum sebelum menyimpan.
      </p>
    </section>
  );
}
