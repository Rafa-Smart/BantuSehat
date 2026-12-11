'use client';

import Link from 'next/link';
import type { ChatSuggestedAction } from '@/domain/entities/chat';

export interface ChatSuggestedActionsProps {
  actions: readonly ChatSuggestedAction[];
  isLatestAiMessage: boolean;
  onSuggestedAction?: (action: ChatSuggestedAction) => void;
}

/** Baris tombol/tautan aksi saran di bawah jawaban AI. Balasan cepat hanya aktif di jawaban AI terbaru. */
export function ChatSuggestedActions({ actions, isLatestAiMessage, onSuggestedAction }: ChatSuggestedActionsProps) {
  return (
    <div
      className="mt-3 pt-2.5 border-t border-[#E2E8F0]/70 flex flex-wrap items-center gap-2"
      aria-label="Pilihan dan langkah lanjutan"
    >
      {actions.map((action) => {
        const toneClass =
          action.tone === 'danger'
            ? 'bg-[#E11D48] hover:bg-[#BE123C] text-white border-[#BE123C]'
            : action.tone === 'primary'
            ? 'bg-[#0284C7] hover:bg-[#0369A1] text-white border-[#0284C7]'
            : 'bg-[#F0F9FF] hover:bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]';

        if (action.kind === 'navigate' && action.href) {
          return (
            <Link
              key={action.id}
              href={action.href}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-[0.98] shadow-2xs ${toneClass}`}
            >
              <span>{action.label}</span>
            </Link>
          );
        }

        if (action.kind === 'emergency_call' && action.href) {
          return (
            <a
              key={action.id}
              href={action.href}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-[0.98] shadow-2xs ${toneClass}`}
            >
              <span>{action.label}</span>
            </a>
          );
        }

        const isQuickReplyDisabled = action.kind === 'quick_reply' && !isLatestAiMessage;
        if (isQuickReplyDisabled) {
          return null;
        }

        return (
          <button
            key={action.id}
            type="button"
            onClick={() => onSuggestedAction?.(action)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-[0.98] shadow-2xs cursor-pointer ${toneClass}`}
          >
            <span>{action.label}</span>
          </button>
        );
      })}
    </div>
  );
}
