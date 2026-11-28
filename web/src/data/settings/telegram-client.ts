import { CSRF_HEADER } from '@/core/security/csrf';

export interface TelegramNotificationStatus {
  phone_number: string | null;
  has_phone_number: boolean;
  timezone: string;
  bot_username: string;
  bot_configured: boolean;
  is_linked: boolean;
  telegram_username: string | null;
  telegram_first_name: string | null;
  telegram_notifications_enabled: boolean;
  telegram_linked_at: string | null;
  welcome_sent?: boolean;
  welcome_error?: string;
}

export interface TelegramWidgetUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
  hash: string;
}

async function parseErrorDetail(resp: Response, fallback: string): Promise<string> {
  try {
    const body = (await resp.json()) as { detail?: string };
    if (body?.detail) return body.detail;
  } catch {
    // ignore JSON parse failure
  }
  return fallback;
}

export async function getTelegramStatus(): Promise<TelegramNotificationStatus> {
  const resp = await fetch('/api/healty/telegram/status', { cache: 'no-store' });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp, 'Gagal memuat status Telegram.'));
  }
  return (await resp.json()) as TelegramNotificationStatus;
}

export async function saveTelegramPhone(
  phoneNumber: string,
  timezone = 'Asia/Jakarta',
): Promise<TelegramNotificationStatus> {
  const resp = await fetch('/api/healty/telegram/phone', {
    method: 'PUT',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({ phone_number: phoneNumber, timezone }),
  });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp, 'Gagal menyimpan nomor HP.'));
  }
  return (await resp.json()) as TelegramNotificationStatus;
}

export async function linkTelegramAccount(
  payload: TelegramWidgetUser,
): Promise<TelegramNotificationStatus> {
  const resp = await fetch('/api/healty/telegram/link', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp, 'Gagal menautkan akun Telegram.'));
  }
  return (await resp.json()) as TelegramNotificationStatus;
}

export async function setTelegramNotificationsEnabled(
  enabled: boolean,
): Promise<TelegramNotificationStatus> {
  const resp = await fetch('/api/healty/telegram/preferences', {
    method: 'PUT',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({ enabled }),
  });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp, 'Gagal memperbarui preferensi Telegram.'));
  }
  return (await resp.json()) as TelegramNotificationStatus;
}

export async function unlinkTelegramAccount(): Promise<TelegramNotificationStatus> {
  const resp = await fetch('/api/healty/telegram/link', {
    method: 'DELETE',
    headers: { [CSRF_HEADER]: '1' },
  });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp, 'Gagal memutuskan koneksi Telegram.'));
  }
  return (await resp.json()) as TelegramNotificationStatus;
}

export async function sendTelegramTestMessage(): Promise<{ ok: boolean; message_id?: number }> {
  const resp = await fetch('/api/healty/telegram/test', {
    method: 'POST',
    headers: { [CSRF_HEADER]: '1' },
  });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp, 'Gagal mengirim pesan tes Telegram.'));
  }
  return (await resp.json()) as { ok: boolean; message_id?: number };
}
