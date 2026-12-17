'use client';

import { useEffect, useState } from 'react';
import {
  disableWebPush,
  enableWebPush,
  getWebNotificationStatus,
  isWebPushSupported,
  sendWebPushTest,
  type WebNotificationStatus,
} from '@/composition/notifications';
import { setTelegramNotificationsEnabled, type TelegramNotificationStatus } from '@/composition/settings';
import {
  announceTelegramStatus,
  loadTelegramStatusOnce,
  TELEGRAM_STATUS_CHANGED_EVENT,
} from './telegram-status-request';

export { TELEGRAM_STATUS_CHANGED_EVENT };

type Feedback = { tone: 'ok' | 'error'; text: string } | null;

export function useNotificationPreferences() {
  const [web, setWeb] = useState<WebNotificationStatus | null>(null);
  const [telegram, setTelegram] = useState<TelegramNotificationStatus | null>(null);
  const [loadingWeb, setLoadingWeb] = useState(true);
  const [loadingTelegram, setLoadingTelegram] = useState(true);
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const [busy, setBusy] = useState<'web' | 'telegram' | 'test' | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const refreshWeb = () => getWebNotificationStatus().then(setWeb).catch(() => setFeedback({ tone: 'error', text: 'Status Web Push belum dapat dimuat.' })).finally(() => setLoadingWeb(false));
  const refreshTelegram = () => loadTelegramStatusOnce().then(setTelegram).catch(() => setTelegram(null)).finally(() => setLoadingTelegram(false));

  useEffect(() => {
    queueMicrotask(() => {
      const browserSupported = isWebPushSupported();
      setSupported(browserSupported);
      setPermission(browserSupported ? Notification.permission : 'unsupported');
    });
    void refreshWeb();
    void refreshTelegram();
    const onTelegramChanged = (event: Event) => setTelegram((event as CustomEvent<TelegramNotificationStatus>).detail);
    window.addEventListener(TELEGRAM_STATUS_CHANGED_EVENT, onTelegramChanged);
    return () => window.removeEventListener(TELEGRAM_STATUS_CHANGED_EVENT, onTelegramChanged);
  }, []);

  const webOn = Boolean(web?.web_enabled && web?.this_browser_subscribed && web?.push_configured);
  const webBlockedReason = !supported
    ? 'Browser ini belum mendukung Web Push. Gunakan Chrome, Edge, atau Firefox terbaru.'
    : web && !web.push_configured
      ? 'Server belum mengaktifkan Web Push (kunci VAPID belum diatur). Hubungi admin.'
      : permission === 'denied'
        ? 'Izin notifikasi diblokir di browser ini. Izinkan notifikasi untuk situs ini di pengaturan browser, lalu muat ulang.'
        : null;

  const telegramLinked = Boolean(telegram?.is_linked);
  const telegramOn = Boolean(telegram?.is_linked && telegram?.telegram_notifications_enabled);
  const telegramBlockedReason = !telegram
    ? null
    : !telegram.bot_configured
      ? 'Bot Telegram belum dikonfigurasi di server.'
      : !telegram.is_linked
        ? 'Belum terhubung. Hubungkan akun Telegram di kartu Telegram di bawah.'
        : null;

  const toggleWeb = async (next: boolean) => {
    setBusy('web');
    setFeedback(null);
    try {
      const status = next ? await enableWebPush(web?.vapid_public_key ?? '') : await disableWebPush();
      setWeb(status);
      setPermission(Notification.permission);
      setFeedback({ tone: 'ok', text: next ? 'Web Push aktif di browser ini.' : 'Web Push dimatikan. Browser ini tidak lagi menerima pengingat.' });
    } catch (error) {
      setFeedback({ tone: 'error', text: error instanceof Error ? error.message : 'Gagal memperbarui Web Push.' });
      void refreshWeb();
    } finally {
      setBusy(null);
    }
  };

  const toggleTelegram = async (next: boolean) => {
    setBusy('telegram');
    setFeedback(null);
    try {
      const status = await setTelegramNotificationsEnabled(next);
      setTelegram(status);
      announceTelegramStatus(status);
      setFeedback({ tone: 'ok', text: next ? 'Pengingat Telegram aktif.' : 'Pengingat Telegram dijeda.' });
    } catch (error) {
      setFeedback({ tone: 'error', text: error instanceof Error ? error.message : 'Gagal memperbarui Telegram.' });
    } finally {
      setBusy(null);
    }
  };

  const sendTest = async () => {
    setBusy('test');
    setFeedback(null);
    try {
      const result = await sendWebPushTest();
      setFeedback({ tone: 'ok', text: `Tes push terkirim ke ${result.sent} browser. Jika belum muncul, cek izin notifikasi browser.` });
    } catch (error) {
      setFeedback({ tone: 'error', text: error instanceof Error ? error.message : 'Tes push gagal dikirim.' });
    } finally {
      setBusy(null);
    }
  };

  return {
    web, telegram, loadingWeb, loadingTelegram, webOn, webBlockedReason, telegramLinked,
    telegramOn, telegramBlockedReason, toggleWeb, toggleTelegram, sendTest, feedback, busy,
  };
}
