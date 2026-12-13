'use client';

import { AlertTriangleIcon } from '@/presentation/components/icons';
import {
  SosCountdownActions,
  SosCountdownTicker,
  SosErrorPanel,
  SosResultPanel,
  SosSendingNotice,
} from './sos-countdown-views';
import { useSosCountdown } from './use-sos-countdown';

interface SosCountdownModalProps {
  open: boolean;
  triggerSource?: 'manual_sos' | 'crisis_chat';
  initialSeconds?: number;
  customMessage?: string;
  onClose: () => void;
}

export function SosCountdownModal({
  open,
  triggerSource = 'manual_sos',
  initialSeconds = 7,
  customMessage,
  onClose,
}: SosCountdownModalProps) {
  const { secondsLeft, sending, result, error, dispatchNow } = useSosCountdown({
    open,
    triggerSource,
    initialSeconds,
    customMessage,
  });

  if (!open) return null;

  const pending = !result && !error && !sending;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi Pengiriman Darurat SOS"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
            <AlertTriangleIcon className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {result
                ? 'Peringatan Darurat Terkirim'
                : sending
                  ? 'Mengirim SOS ke Telegram...'
                  : triggerSource === 'crisis_chat'
                    ? 'Deteksi Krisis — Mengirim Sinyal SOS'
                    : 'Mengirim Sinyal Darurat SOS'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {result
                ? 'Notifikasi darurat telah dikirim di background ke kontak Telegram aktif Anda.'
                : 'Pesan darurat & lokasi GPS akan dikirim otomatis ke semua kontak Telegram aktif jika tidak dibatalkan.'}
            </p>
          </div>
        </div>

        {pending ? <SosCountdownTicker secondsLeft={secondsLeft} /> : null}
        {sending ? <SosSendingNotice /> : null}
        {result ? <SosResultPanel result={result} /> : null}
        {error ? <SosErrorPanel error={error} /> : null}

        <SosCountdownActions
          pending={pending}
          onClose={onClose}
          onSendNow={() => void dispatchNow()}
        />
      </div>
    </div>
  );
}
