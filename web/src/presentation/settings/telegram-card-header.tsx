import type { TelegramNotificationStatus } from '@/composition/settings';
import { CheckCircleIcon } from '../components/icons';

interface TelegramCardHeaderProps {
  status: TelegramNotificationStatus | null;
  botUsername: string;
}

export function TelegramCardHeader({ status, botUsername }: TelegramCardHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf3f5] pb-4">
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-sky-600 text-xl text-white shadow-sm">✈️</span>
        <div className="min-w-0">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eaf6f7] border border-[#d7ecee] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0c5260]">
          Bot @{botUsername}
        </span>
        <h3
          id="telegram-reminder-heading"
          className="text-base font-extrabold text-[#0b2d3d] tracking-tight mt-1.5"
        >
          Notifikasi Pengingat Obat &amp; Luka via Telegram
        </h3>
        <p className="text-xs text-[#526e7b] mt-0.5 leading-relaxed">
          Aktifkan pengiriman jadwal pengingat otomatis ke Telegram setelah akun terhubung dan percakapan dengan bot dimulai.
        </p>
        </div>
      </div>

      {status?.is_linked ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
          <CheckCircleIcon size={14} className="text-emerald-700" />
          <span>
            Terhubung {status.telegram_username ? `(@${status.telegram_username})` : ''}
          </span>
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f7f8] border border-[#e1eaef] px-3 py-1 text-xs font-bold text-[#526e7b]">
          Belum Terhubung
        </span>
      )}
    </div>
  );
}
