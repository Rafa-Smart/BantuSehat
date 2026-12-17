'use client';

import { useEffect, useState } from 'react';
import { announceTelegramStatus, loadTelegramStatusOnce } from './telegram-status-request';
import {
  linkTelegramAccount,
  sendTelegramTestMessage,
  setTelegramNotificationsEnabled,
  unlinkTelegramAccount,
  type TelegramNotificationStatus,
  type TelegramWidgetUser,
} from '@/composition/settings';

interface TelegramStatusInput {
  initialStatus: TelegramNotificationStatus | null;
  skipInitialFetch: boolean;
}

export function useTelegramStatus({ initialStatus, skipInitialFetch }: TelegramStatusInput) {
  const [status, setStatus] = useState<TelegramNotificationStatus | null>(initialStatus);
  const [loading, setLoading] = useState(!initialStatus && !skipInitialFetch);
  const [linking, setLinking] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (skipInitialFetch) return;
    let active = true;
    loadTelegramStatusOnce()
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
      announceTelegramStatus(updated);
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
      const updated = await setTelegramNotificationsEnabled(!status.telegram_notifications_enabled);
      setStatus(updated);
      announceTelegramStatus(updated);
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
      announceTelegramStatus(updated);
      setNotice('Tautan Telegram berhasil diputuskan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memutuskan tautan Telegram.');
    }
  };

  return {
    status,
    loading,
    linking,
    testing,
    error,
    notice,
    handleTelegramAuth,
    handleToggleEnabled,
    handleSendTest,
    handleUnlink,
  };
}
