'use client';

import { getTelegramStatus, type TelegramNotificationStatus } from '@/composition/settings';

/** Dikirim bersama status terbaru agar kartu lain memperbarui tampilan tanpa memuat ulang. */
export const TELEGRAM_STATUS_CHANGED_EVENT = 'healty:telegram-status-changed';

let inFlight: Promise<TelegramNotificationStatus> | null = null;

/**
 * Menggabungkan permintaan status Telegram yang berjalan bersamaan, misalnya dari
 * kartu preferensi dan kartu Telegram yang dimuat pada saat yang sama.
 */
export function loadTelegramStatusOnce(): Promise<TelegramNotificationStatus> {
  if (!inFlight) {
    inFlight = getTelegramStatus().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

export function announceTelegramStatus(status: TelegramNotificationStatus): void {
  window.dispatchEvent(new CustomEvent<TelegramNotificationStatus>(TELEGRAM_STATUS_CHANGED_EVENT, { detail: status }));
}
