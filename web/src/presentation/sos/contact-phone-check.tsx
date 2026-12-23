'use client';

import type { SosValidatePhoneResponse } from '@/domain/entities/emergency-ice';

interface ContactPhoneCheckProps {
  phoneCheck: SosValidatePhoneResponse;
  copiedId: string | null;
  onCopy: (key: string, link: string) => void;
}

export function ContactPhoneCheck({ phoneCheck, copiedId, onCopy }: ContactPhoneCheckProps) {
  return (
    <div
      className={`rounded-xl border px-3 py-2 text-xs ${
        phoneCheck.found
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : 'border-amber-200 bg-amber-50 text-amber-900'
      }`}
    >
      <div className="space-y-1.5">
        <p className="font-semibold">
          {phoneCheck.found
            ? '✅ Nomor ini sudah terverifikasi lewat Telegram di BantuSehat.'
            : '⚠️ Nomor ini belum terverifikasi lewat Telegram di BantuSehat.'}
        </p>
        <p className="text-[11px]">
          Kirim tautan undangan ini. Penerima menekan <b>Start</b> di Telegram 1x untuk menyetujui menjadi kontak darurat:
        </p>
        {phoneCheck.invite_link ? (
          <div className="flex flex-wrap items-center gap-2">
            <code className="max-w-full truncate rounded-lg bg-white/80 px-2 py-1 text-[11px] text-slate-700">
              {phoneCheck.invite_link}
            </code>
            <button
              type="button"
              onClick={() => onCopy('preview', phoneCheck.invite_link!)}
              className="rounded-lg bg-amber-900 px-2.5 py-1 text-[11px] font-bold text-white"
            >
              {copiedId === 'preview' ? 'Tersalin!' : 'Salin Link'}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
