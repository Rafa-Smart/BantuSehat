'use client';

import { getTelegramStatus, type TelegramNotificationStatus } from '@/composition/settings';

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
