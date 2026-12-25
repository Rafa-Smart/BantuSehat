'use client';

import { SaveToSoapButton } from '@/presentation/soap/save-to-soap-button';
import { TuneIcon } from '@/presentation/components/icons';
import './chat-toolbar.css';

export interface ChatToolbarProps {
  consultationId: string | undefined;
  isLoading: boolean;
  isLoadingHistory: boolean;
  onOpenHistory: () => void;
  onOpenParameters: () => void;
  onRequestNewConsultation: () => void;
  soapContextCount: number;
  onOpenSoapContext: () => void;
}

/** Baris atas: status percakapan + Riwayat / Baru. Baris bawah: chip konteks (SOAP, simpan, parameter). */
export function ChatToolbar({
  consultationId,
  isLoading,
  isLoadingHistory,
  onOpenHistory,
  onOpenParameters,
  onRequestNewConsultation,
  soapContextCount,
  onOpenSoapContext,
}: ChatToolbarProps) {
  return (
    <div className="chat-toolbar">
      <div className="chat-toolbar-head">
        <div className="chat-toolbar-label">
          <span className="chat-toolbar-dot" aria-hidden="true" />
          <span>{consultationId ? 'Percakapan aktif' : 'Percakapan baru'}</span>
        </div>
        <div className="chat-toolbar-actions">
          <button type="button" onClick={onOpenHistory} disabled={isLoading || isLoadingHistory} className="chat-toolbar-button">
            Riwayat
          </button>
          <button
            type="button"
            onClick={onRequestNewConsultation}
            disabled={isLoading || isLoadingHistory}
            aria-label="Mulai konsultasi baru"
            className="chat-toolbar-button chat-toolbar-button--primary"
          >
            <span className="sm:hidden">Baru</span>
            <span className="hidden sm:inline">Konsultasi baru</span>
          </button>
        </div>
      </div>
      <div className="chat-toolbar-chips" role="group" aria-label="Konteks dan penyimpanan">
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
          onClick={onOpenParameters}
          aria-label="Atur Parameter Klinis (Nyeri & Durasi)"
          className="chat-toolbar-button"
        >
          <TuneIcon size={15} />
          <span>Nyeri &amp; durasi</span>
        </button>
        <SaveToSoapButton
          sources={{ consultation_id: consultationId ?? undefined }}
          disabled={!consultationId}
          label="Simpan ke SOAP"
          variant="secondary"
          className="chat-toolbar-soap"
        />
      </div>
    </div>
  );
}
