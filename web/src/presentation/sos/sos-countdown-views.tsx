'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import type { SosTriggerResponse } from '@/domain/entities/emergency-ice';
import { CheckCircleIcon } from '@/presentation/components/icons';

export function SosCountdownTicker({ secondsLeft }: { secondsLeft: number }) {
  return (
    <div className="rounded-2xl bg-rose-50 p-4 text-center space-y-1">
      <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
        Mengirim otomatis dalam
      </p>
      <p className="text-4xl font-black text-rose-700 tabular-nums">{secondsLeft}</p>
      <p className="text-[11px] text-rose-600">
        Tekan Batalkan jika tombol tertekan tidak sengaja.
      </p>
    </div>
  );
}

export function SosSendingNotice() {
  return (
    <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-50 p-5 text-sm font-semibold text-slate-700">
      <BusySkeleton />
      <span>Mengambil lokasi & mengirim pesan Telegram...</span>
    </div>
  );
}

export function SosResultPanel({ result }: { result: SosTriggerResponse }) {
  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-2 text-xs text-emerald-900">
      <div className="flex items-center gap-2 font-bold">
        <CheckCircleIcon className="h-4 w-4 text-emerald-700" />
        <span>
          Terkirim ke {result.sent_count} dari {result.total_active} kontak aktif
          {result.location_included ? ' (dengan Pin Lokasi GPS)' : ''}.
        </span>
      </div>
      {result.sent_to.length > 0 ? (
        <ul className="list-disc pl-5 text-[11px]">
          {result.sent_to.map((r) => (
            <li key={r.id}>
              {r.name} ({r.phone})
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function SosErrorPanel({ error }: { error: string }) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-2">
      <p className="font-bold">{error}</p>
      <p className="text-[11px]">
        Anda tetap dapat menghubungi layanan darurat nasional <b>119</b> secara langsung.
      </p>
    </div>
  );
}

export function SosCountdownActions({
  pending,
  onClose,
  onSendNow,
}: {
  pending: boolean;
  onClose: () => void;
  onSendNow: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
      {pending ? (
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Batalkan
          </button>
          <button
            type="button"
            onClick={onSendNow}
            className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
          >
            Kirim Sekarang
          </button>
        </>
      ) : (
        <>
          <a
            href="tel:119"
            className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800"
          >
            Telepon 119
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
          >
            Tutup
          </button>
        </>
      )}
    </div>
  );
}
