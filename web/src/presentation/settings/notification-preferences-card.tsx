'use client';

import { useEffect, useState } from 'react';
import { readNotificationPreferences, writeNotificationPreferences } from '@/data/notifications/notification-center-store';
import {
  getWebNotificationStatus,
  setWebNotificationsEnabled,
  testWebPushConnection,
  type WebNotificationStatus,
} from '@/data/notifications/web-push-client';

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

  return (
    <section aria-labelledby="notification-preferences-heading" className="lg:col-span-12 rounded-3xl border border-indigo-200/80 bg-white/85 p-6 shadow-sm sm:p-8">
      <h3 id="notification-preferences-heading" className="text-lg font-extrabold text-navy-800">Preferensi notifikasi</h3>
      <p className="mt-1 text-sm text-slate-600">Pengingat web tetap dapat diterima saat tab BantuSehat tertutup jika browser dan perangkat mendukung push.</p>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <label className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4">
          <span><strong className="block text-sm text-navy-900">Web</strong><small className="text-slate-600">{status?.this_browser_subscribed ? 'Browser ini terdaftar' : 'Perlu izin browser'}</small></span>
          <input type="checkbox" disabled={busy || !status} checked={Boolean(status?.web_enabled && status?.this_browser_subscribed)} onChange={(event) => void toggleWeb(event.target.checked)} className="h-5 w-5 accent-indigo-600" />
        </label>
        <div className="rounded-2xl border border-slate-200 p-4"><strong className="block text-sm text-navy-900">Flutter native</strong><small className="text-slate-600">Atur izin di aplikasi dan pengaturan perangkat.</small></div>
        <div className="rounded-2xl border border-slate-200 p-4"><strong className="block text-sm text-navy-900">Telegram</strong><small className="text-slate-600">Sambungkan dan atur bot pada bagian di bawah.</small></div>
      </div>
      <button type="button" disabled={!status?.web_enabled || busy} onClick={() => void testWebPushConnection().then(() => setFeedback('Tes koneksi browser berhasil.')).catch((error: unknown) => setFeedback(error instanceof Error ? error.message : 'Tes koneksi gagal.'))} className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-900 disabled:opacity-50">Tes koneksi web</button>
      {feedback && <p role="status" className="mt-3 text-sm text-slate-700">{feedback}</p>}
    </section>
  );
}
