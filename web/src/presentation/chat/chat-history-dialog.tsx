'use client';

import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import type { ChatConversationSummary } from '@/domain/entities/chat';

export interface ChatHistoryDialogProps {
  isLoadingHistory: boolean;
  historyError: string | null;
  conversationHistory: ChatConversationSummary[];
  onClose: () => void;
  onOpenConversation: (consultationId: string) => void;
}

export function ChatHistoryDialog({
  isLoadingHistory,
  historyError,
  conversationHistory,
  onClose,
  onOpenConversation,
}: ChatHistoryDialogProps) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-4" role="presentation">
      <section role="dialog" aria-modal="true" aria-labelledby="chat-history-title" className="w-full max-w-lg max-h-[80dvh] overflow-hidden rounded-[24px] bg-[#f8fbfc] shadow-[0_24px_70px_rgba(11,64,87,0.22)]">
        <div className="flex items-center justify-between border-b border-[#dcebf0] p-5">
          <div><h2 id="chat-history-title" className="font-bold text-[#153746]">Riwayat chat</h2><p className="text-xs text-[#57717d]">Percakapan tersimpan di akun Anda</p></div>
          <button type="button" onClick={onClose} className="rounded-xl px-3 py-2 text-sm font-semibold text-[#17495c] hover:bg-[#eaf5f7]">Tutup</button>
        </div>
        <div className="max-h-[65dvh] space-y-2 overflow-y-auto p-4">
          {isLoadingHistory ? <LoadingSkeleton variant="list" label="Memuat riwayat chat" /> : historyError ? <p role="alert" className="py-8 text-center text-sm text-rose-700">{historyError}</p> : conversationHistory.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Belum ada percakapan tersimpan.</p> : conversationHistory.map((item) => (
            <button key={item.consultationId} type="button" onClick={() => void onOpenConversation(item.consultationId)} className="w-full rounded-2xl border border-[#dcebf0] bg-white p-3 text-left transition-colors hover:border-[#a9d5df] hover:bg-[#eaf5f7]">
              <span className="block truncate text-sm font-semibold text-[#153746]">{item.title || 'Konsultasi kesehatan'}</span>
              <span className="mt-1 block text-xs text-[#57717d]">{new Date(item.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} · {new Date(item.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
