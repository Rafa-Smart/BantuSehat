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
      {phoneCheck.found ? (
        <p className="font-semibold">
          ✅ Nomor terdaftar di BantuSehat &amp; sudah login Telegram
          {phoneCheck.telegram_username ? ` (@${phoneCheck.telegram_username})` : ''}. Siap menerima SOS otomatis!
        </p>
      ) : (
        <div className="space-y-1.5">
          <p className="font-semibold">
            {phoneCheck.has_account
              ? '⚠️ Nomor ada di BantuSehat, tetapi pemiliknya belum pernah login Telegram di aplikasi.'
              : '⚠️ Nomor belum terdaftar & belum pernah login Telegram di BantuSehat.'}
          </p>
          <p className="text-[11px]">
            {phoneCheck.has_account
              ? 'Minta penerima login Telegram di aplikasi BantuSehat, atau kirim link undangan ini agar mereka tekan Start di Telegram 1x:'
              : 'Simpan kontak lalu kirim tautan undangan ini agar penerima menekan '}
            {!phoneCheck.has_account ? <b>Start</b> : null}
            {!phoneCheck.has_account ? ' di Telegram 1x:' : null}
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
      )}
    </div>
);
}
