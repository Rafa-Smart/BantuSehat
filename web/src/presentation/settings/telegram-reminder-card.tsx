'use client';

import { useEffect, useState } from 'react';
import {
  getTelegramStatus,
  linkTelegramAccount,
  sendTelegramTestMessage,
  setTelegramNotificationsEnabled,
  unlinkTelegramAccount,
  type TelegramNotificationStatus,
  type TelegramWidgetUser,
} from '@/data/settings/telegram-client';
import { AlertTriangleIcon, CheckCircleIcon } from '../components/icons';
import { TelegramLoginWidget } from './telegram-login-widget';

export interface TelegramReminderCardProps {
  initialStatus?: TelegramNotificationStatus | null;
  skipInitialFetch?: boolean;
}

const DEFAULT_BOT_USERNAME =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME) ||
  'BantuSehatBot';

export function TelegramReminderCard({
  initialStatus = null,
  skipInitialFetch = false,
}: TelegramReminderCardProps) {
  const [status, setStatus] = useState<TelegramNotificationStatus | null>(initialStatus);
  const [loading, setLoading] = useState(!initialStatus && !skipInitialFetch);
  const [linking, setLinking] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (skipInitialFetch) return;
    let active = true;
    getTelegramStatus()
      .then((res) => {
        if (!active) return;
        setStatus(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Status Telegram belum dapat dimuat. Coba muat ulang halaman.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [skipInitialFetch]);

  const handleTelegramAuth = async (user: TelegramWidgetUser) => {
    setError(null);
    setNotice(null);
    setLinking(true);
    try {
      const updated = await linkTelegramAccount(user);
      setStatus(updated);
      setNotice(
        updated.welcome_sent
          ? 'Telegram terhubung! Pesan konfirmasi dari @BantuSehatBot sudah dikirim ke Telegram Anda.'
          : 'Akun tertaut, tetapi bot belum bisa mengirim pesan. Buka @BantuSehatBot, tekan Start (/start), lalu kirim pesan tes dari halaman ini.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menautkan Telegram.');
    } finally {
      setLinking(false);
    }
  };

  const handleToggleEnabled = async () => {
    if (!status) return;
    setError(null);
    setNotice(null);
    try {
      const updated = await setTelegramNotificationsEnabled(
        !status.telegram_notifications_enabled,
      );
      setStatus(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui preferensi notifikasi.');
    }
  };

  const handleSendTest = async () => {
    setError(null);
    setNotice(null);
    setTesting(true);
    try {
      await sendTelegramTestMessage();
      setNotice('Pesan tes berhasil dikirim ke Telegram Anda.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pesan tes.');
    } finally {
      setTesting(false);
    }
  };

  const handleUnlink = async () => {
    setError(null);
    setNotice(null);
    try {
      const updated = await unlinkTelegramAccount();
      setStatus(updated);
      setNotice('Tautan Telegram berhasil diputuskan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memutuskan tautan Telegram.');
    }
  };

  const botUsername = status?.bot_username || DEFAULT_BOT_USERNAME;

  return (
    <section
      id="telegram"
      aria-labelledby="telegram-reminder-heading"
      className="lg:col-span-12 bg-white/85 backdrop-blur-xl border border-sky-200/80 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sky-800">
            Bot @{botUsername}
          </span>
          <h3
            id="telegram-reminder-heading"
            className="text-lg font-extrabold text-navy-800 mt-1.5"
          >
            Notifikasi Pengingat Obat &amp; Luka via Telegram
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
            Selain alarm native &amp; widget Android, aktifkan pengiriman jadwal pengingat otomatis ke
            Telegram setelah akun terhubung dan percakapan dengan bot dimulai melalui tombol Start.
          </p>
        </div>

        {status?.is_linked ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
            <CheckCircleIcon size={15} className="text-emerald-700" />
            <span>
              Terhubung {status.telegram_username ? `(@${status.telegram_username})` : ''}
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
            Belum Terhubung
          </span>
        )}
      </div>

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

      {loading ? (
        <p className="text-xs text-slate-500">Memuat status koneksi Telegram...</p>
      ) : (
        <div className="rounded-2xl border border-sky-200/80 bg-sky-50/40 p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-navy-800">
              Hubungkan Akun Telegram
            </p>

            {status?.is_linked ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-200 bg-white p-3.5 text-xs space-y-1">
                  <p className="font-bold text-emerald-900">
                    Akun terhubung: {status.telegram_first_name || 'Pengguna Telegram'}{' '}
                    {status.telegram_username ? `(@${status.telegram_username})` : ''}
                  </p>
                  <p className="text-slate-600">
                    {status.phone_number ? (
                      <>
                        Nomor terdaftar: <strong>{status.phone_number}</strong> ·{' '}
                      </>
                    ) : null}
                    Zona waktu: <strong>{status.timezone || 'Asia/Jakarta'}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleEnabled}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      status.telegram_notifications_enabled
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                    }`}
                  >
                    {status.telegram_notifications_enabled
                      ? 'Notifikasi Aktif'
                      : 'Notifikasi Dijeda'}
                  </button>

                  <button
                    type="button"
                    disabled={testing}
                    onClick={handleSendTest}
                    className="rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 px-3.5 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
                  >
                    {testing ? 'Mengirim...' : 'Kirim Tes Notifikasi'}
                  </button>

                  <button
                    type="button"
                    onClick={handleUnlink}
                    className="rounded-xl border border-rose-200 bg-white hover:bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 transition-colors cursor-pointer"
                  >
                    Putuskan Telegram
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Klik tombol resmi di bawah untuk masuk ke Telegram (Telegram akan meminta nomor
                  HP Anda secara langsung) lalu centang izin pesan dari{' '}
                  <strong>@{botUsername}</strong>. Pengingat otomatis akan langsung aktif tanpa
                  perlu mengetik <code>/start</code>.
                </p>
                {linking ? (
                  <p className="text-xs font-bold text-sky-700">Memverifikasi akun Telegram...</p>
                ) : status?.bot_identity_checked && status.bot_identity_valid === false ? (
                  <p className="text-xs font-bold text-rose-700">
                    Login Telegram belum tersedia sampai konfigurasi token bot diperbaiki.
                  </p>
                ) : (
                  <TelegramLoginWidget
                    botUsername={botUsername}
                    onAuth={handleTelegramAuth}
                  />
                )}
              </div>
            )}
          </div>

          <p className="text-[11px] text-slate-500">
            Keamanan: Tanda tangan login diverifikasi kriptografis (HMAC-SHA256) di server. Anda
            dapat menjeda atau memutuskan tautan kapan saja.
          </p>
        </div>
      )}
    </section>
  );
}
