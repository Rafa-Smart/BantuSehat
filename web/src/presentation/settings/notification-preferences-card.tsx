'use client';

import { useEffect, useState } from 'react';
import { readNotificationPreferences, writeNotificationPreferences } from '@/data/notifications/notification-center-store';
import {
  getWebNotificationStatus,
  setWebNotificationsEnabled,
  testWebPushConnection,
  type WebNotificationStatus,
} from '@/data/notifications/web-push-client';
import { CheckCircleIcon } from '../components/icons';

export function NotificationPreferencesCard() {
  const [status, setStatus] = useState<WebNotificationStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    void getWebNotificationStatus().then(setStatus).catch(() => setFeedback('Status notifikasi belum dapat dimuat.'));
  }, []);

  const toggleWeb = async (enabled: boolean) => {
    if (!status) return;
    setBusy(true);
    setFeedback(null);
    try {
      const next = await setWebNotificationsEnabled(enabled, status.vapid_public_key);
      setStatus(next);
      const local = readNotificationPreferences();
      writeNotificationPreferences({ ...local, app: { ...local.app, medication: enabled } });
      setFeedback(enabled ? 'Notifikasi web aktif pada browser ini.' : 'Notifikasi web dijeda.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Gagal memperbarui notifikasi web.');
    } finally {
      setBusy(false);
    }
  };

  const webChecked = Boolean(status?.web_enabled && status?.this_browser_subscribed);

  return (
    <section
      aria-labelledby="notification-preferences-heading"
      className="settings-card w-full p-6 sm:p-7 flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf3f5] pb-4 mb-5">
          <div>
            <span className="inline-flex items-center rounded-full bg-[#eaf6f7] border border-[#d7ecee] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0c5260]">
              Multi-Kanal
            </span>
            <h3 id="notification-preferences-heading" className="text-base font-extrabold text-[#0b2d3d] tracking-tight mt-1.5">
              Preferensi Notifikasi
            </h3>
          </div>
          {webChecked ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
              <CheckCircleIcon size={14} className="text-emerald-700" />
              <span>Web Push Aktif</span>
            </span>
          ) : null}
        </div>

        <p className="text-xs text-[#526e7b] leading-relaxed mb-4">
          Pengingat web tetap dapat diterima saat tab BantuSehat tertutup jika browser dan perangkat mendukung push.
        </p>

        <div className="space-y-3">
          <label className="settings-tile flex items-center justify-between gap-3 p-4 cursor-pointer hover:border-[#b6dfe3] transition-colors">
            <span>
              <strong className="block text-sm font-bold text-[#0b2d3d]">Web Push Browser</strong>
              <small className="text-xs text-[#526e7b]">
                {status?.this_browser_subscribed ? 'Browser ini terdaftar untuk pengingat' : 'Perlu izin notifikasi browser'}
              </small>
            </span>
            <input
              type="checkbox"
              disabled={busy || !status}
              checked={webChecked}
              onChange={(event) => void toggleWeb(event.target.checked)}
              className="h-5 w-5 accent-[#0d6873] cursor-pointer"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="settings-tile p-3.5">
              <strong className="block text-xs font-extrabold text-[#0b2d3d]">Aplikasi Android</strong>
              <small className="block text-[11px] text-[#526e7b] mt-0.5 leading-relaxed">
                Atur izin alarm presisi di aplikasi dan pengaturan perangkat.
              </small>
            </div>
            <div className="settings-tile p-3.5">
              <strong className="block text-xs font-extrabold text-[#0b2d3d]">Bot Telegram</strong>
              <small className="block text-[11px] text-[#526e7b] mt-0.5 leading-relaxed">
                Sambungkan dan atur pengingat obat pada kartu di samping.
              </small>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-[#edf3f5] flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          disabled={!status?.web_enabled || busy}
          onClick={() =>
            void testWebPushConnection()
              .then(() => setFeedback('Tes koneksi browser berhasil.'))
              .catch((error: unknown) => setFeedback(error instanceof Error ? error.message : 'Tes koneksi gagal.'))
          }
          className="rounded-xl border border-[#cce6ea] bg-[#eaf6f7] hover:bg-[#d7ecee] px-4 py-2 text-xs font-bold text-[#0c5260] disabled:opacity-50 transition-colors cursor-pointer"
        >
          Tes koneksi web
        </button>
        {feedback && (
          <p role="status" className="text-xs font-semibold text-[#0b2d3d]">
            {feedback}
          </p>
        )}
      </div>
    </section>
  );
}
