'use client';

import { SaveToSoapButton } from '@/presentation/soap/save-to-soap-button';
import { TuneIcon } from '@/presentation/components/icons';

export interface ChatToolbarProps {
  consultationId: string | undefined;
  isLoading: boolean;
  isLoadingHistory: boolean;
  onOpenHistory: () => void;
  onOpenParameters: () => void;
  onRequestNewConsultation: () => void;
  onSoapSaved?: (recordId: string) => void;
  soapContextCount: number;
  onOpenSoapContext: () => void;
}

export function ChatToolbar({
  consultationId,
  isLoading,
  isLoadingHistory,
  onOpenHistory,
  onOpenParameters,
  onRequestNewConsultation,
  onSoapSaved,
  soapContextCount,
  onOpenSoapContext,
}: ChatToolbarProps) {
  return (
    <div className="chat-toolbar">
      <div className="chat-toolbar-label">
        <span className="chat-toolbar-dot" aria-hidden="true" />
        <span>{consultationId ? 'Percakapan aktif' : 'Percakapan baru'}</span>
      </div>
      <div className="chat-toolbar-actions">
        <button
          type="button"
          onClick={onOpenSoapContext}
          disabled={isLoading}
          aria-label={soapContextCount > 0 ? `Konteks SOAP untuk AI, ${soapContextCount} catatan dipilih` : 'Pilih konteks SOAP untuk AI'}
          className="chat-toolbar-button"
        >
          Konteks SOAP{soapContextCount > 0 ? ` · ${soapContextCount}` : ''}
        </button>
        <button
          type="button"
          onClick={onOpenHistory}
          disabled={isLoading || isLoadingHistory}
          className="chat-toolbar-button"
        >
          Riwayat
        </button>
        <SaveToSoapButton
          sources={{ consultation_id: consultationId ?? undefined }}
          disabled={!consultationId}
          onSaved={(record) => onSoapSaved?.(record.recordId)}
          label="Simpan ke SOAP"
          className="chat-toolbar-soap !min-h-10 !rounded-xl !bg-[#0b4057] !px-3 !py-2 !text-xs !font-bold hover:!bg-[#14566f]"
        />
        <button
          type="button"
          onClick={onOpenParameters}
          title="Atur Parameter Klinis (Nyeri & Durasi)"
          aria-label="Atur Parameter Klinis (Nyeri & Durasi)"
          className="chat-toolbar-button chat-toolbar-icon"
        >
          <TuneIcon size={18} />
        </button>
        <button
          type="button"
          onClick={onRequestNewConsultation}
          disabled={isLoading || isLoadingHistory}
          aria-label="Mulai konsultasi baru"
          className="chat-toolbar-button"
        >
          <span className="sm:hidden">Baru</span>
          <span className="hidden sm:inline">Konsultasi baru</span>
        </button>
      </div>
    </div>
  );
}
