import { CSRF_HEADER } from '@/core/security/csrf';

export interface TelegramNotificationStatus {
  phone_number: string | null;
  has_phone_number: boolean;
  timezone: string;
  bot_username: string;
  bot_configured: boolean;
  bot_identity_checked?: boolean;
  bot_identity_valid?: boolean | null;
  bot_identity_error?: string | null;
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
  console.info('[TelegramWidget] Sending verified widget result to the app API', {
    endpoint: '/api/healty/telegram/link',
    hasUserId: Number.isInteger(payload.id) && payload.id > 0,
    hasAuthDate: Number.isFinite(payload.auth_date),
    hasHash: typeof payload.hash === 'string' && payload.hash.length > 0,
  });
  const resp = await fetch('/api/healty/telegram/link', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    const detail = await parseErrorDetail(resp, 'Gagal menautkan akun Telegram.');
    console.error('[TelegramWidget] App API rejected Telegram link', {
      status: resp.status,
      detail,
      hint: resp.status === 401
        ? 'Sesi aplikasi tidak valid/kedaluwarsa. Masuk ulang lalu coba lagi.'
        : resp.status === 403
          ? 'Verifikasi widget ditolak. Pastikan TELEGRAM_BOT_TOKEN di backend adalah token terbaru untuk bot ini, lalu restart backend.'
        : resp.status === 400
          ? 'Simpan nomor HP terlebih dahulu dan ulangi login Telegram.'
          : undefined,
    });
    throw new Error(detail);
  }
  console.info('[TelegramWidget] Telegram account linked');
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
