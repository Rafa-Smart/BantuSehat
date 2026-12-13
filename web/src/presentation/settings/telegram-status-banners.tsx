import type { TelegramNotificationStatus } from '@/composition/settings';
import { AlertTriangleIcon, CheckCircleIcon } from '../components/icons';

interface TelegramStatusBannersProps {
  status: TelegramNotificationStatus | null;
  loading: boolean;
  error: string | null;
  notice: string | null;
  botUsername: string;
}

export function TelegramStatusBanners({ status, loading, error, notice, botUsername }: TelegramStatusBannersProps) {
  return (
    <>
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800"
        >
          <AlertTriangleIcon size={16} className="shrink-0 mt-0.5 text-rose-700" />
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? (
        <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
          <CheckCircleIcon size={16} className="shrink-0 mt-0.5 text-emerald-700" />
          <span>{notice}</span>
        </div>
      ) : null}

      {!loading && status && !status.bot_configured ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-900 space-y-1">
          <p className="font-bold">Bot Telegram Belum Dikonfigurasi di Server (TELEGRAM_BOT_TOKEN kosong)</p>
          <p className="leading-relaxed">
            Untuk mengirim pesan asli ke Telegram: buat bot di <strong>@BotFather</strong> (<code className="bg-amber-100 px-1 rounded">/newbot</code>), isi{' '}
            <code className="bg-amber-100 px-1 rounded">TELEGRAM_BOT_TOKEN</code> &amp;{' '}
            <code className="bg-amber-100 px-1 rounded">TELEGRAM_BOT_USERNAME</code> di <code className="bg-amber-100 px-1 rounded">backend/.env</code>, lalu klik Start pada bot Anda.
          </p>
        </div>
      ) : null}

      {!loading && status?.bot_configured && status.bot_identity_checked && status.bot_identity_valid === false ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-1"
        >
          <p className="font-bold">Token bot Telegram di server tidak cocok dengan @{botUsername}</p>
          <p className="leading-relaxed">
            Administrator perlu memasang token terbaru milik <strong>@{botUsername}</strong> pada{' '}
            <code className="rounded bg-rose-100 px-1">TELEGRAM_BOT_TOKEN</code>, lalu me-restart backend.
            Tombol login dinonaktifkan sementara agar akun tidak terus menerima error 403.
          </p>
        </div>
      ) : null}
    </>
  );
}
