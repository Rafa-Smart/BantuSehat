'use client';

import { BusySkeleton, LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import type { TelegramNotificationStatus, TelegramWidgetUser } from '@/composition/settings';
import { TelegramLoginWidget } from './telegram-login-widget';

interface TelegramLinkPanelProps {
  status: TelegramNotificationStatus | null;
  loading: boolean;
  linking: boolean;
  testing: boolean;
  botUsername: string;
  onAuth: (user: TelegramWidgetUser) => Promise<void>;
  onToggleEnabled: () => Promise<void>;
  onSendTest: () => Promise<void>;
  onUnlink: () => Promise<void>;
}

export function TelegramLinkPanel({
  status,
  loading,
  linking,
  testing,
  botUsername,
  onAuth,
  onToggleEnabled,
  onSendTest,
  onUnlink,
}: TelegramLinkPanelProps) {
  return (
    <>
      {loading ? (
        <LoadingSkeleton variant="list" count={1} label="Memuat status koneksi Telegram" />
      ) : (
        <div className="settings-tile p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0b2d3d]">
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
                    onClick={() => void onToggleEnabled()}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      status.telegram_notifications_enabled
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                    }`}
                  >
                    {status.telegram_notifications_enabled ? 'Notifikasi Aktif' : 'Notifikasi Dijeda'}
                  </button>
                  <a href="#notification-preferences" className="text-xs font-bold text-[#0c5260] underline">Atur di Preferensi Notifikasi</a>

                  <button
                    type="button"
                    disabled={testing}
                    onClick={onSendTest}
                    className="rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 px-3.5 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
                  >
                    {testing ? <><BusySkeleton /> Mengirim...</> : 'Kirim Tes Notifikasi'}
                  </button>

                  <button
                    type="button"
                    onClick={onUnlink}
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
                    onAuth={onAuth}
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
    </>
  );
}
