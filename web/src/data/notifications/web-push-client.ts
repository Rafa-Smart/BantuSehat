import { CSRF_HEADER } from '@/core/security/csrf';

export type WebNotificationStatus = {
  web_enabled: boolean;
  native_enabled: boolean;
  has_web_subscription: boolean;
  /** Dibaca dari browser ini (PushManager), bukan dari server. */
  this_browser_subscribed?: boolean;
  /** Server punya kunci VAPID lengkap dan bisa mengirim push. */
  push_configured: boolean;
  vapid_public_key: string;
};

export type WebPushTestResult = { ok: boolean; sent: number; failed: number };

type PushSubscriptionJson = { endpoint: string; keys?: { p256dh?: string; auth?: string } };

async function parseError(response: Response): Promise<Error> {
  try {
    const body = await response.json() as { detail?: string };
    if (body.detail) return new Error(body.detail);
  } catch { /* no JSON body */ }
  return new Error('Pengaturan notifikasi gagal disimpan.');
}

/** Browser ini mendukung Web Push (service worker + PushManager + Notification). */
export function isWebPushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** Langganan push milik browser ini, atau null jika belum berlangganan. */
export async function getBrowserPushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration('/healty-push-sw.js');
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function getWebNotificationStatus(): Promise<WebNotificationStatus> {
  const response = await fetch('/api/healty/notifications/status', { cache: 'no-store' });
  if (!response.ok) throw await parseError(response);
  const status = await response.json() as WebNotificationStatus;
  try {
    status.this_browser_subscribed = Boolean(await getBrowserPushSubscription());
  } catch {
    status.this_browser_subscribed = false;
  }
  return status;
}

function decodeVapidKey(value: string): ArrayBuffer {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const binary = atob((value + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0)).buffer;
}

function subscriptionBody(subscription: PushSubscription) {
  const json = subscription.toJSON() as PushSubscriptionJson;
  return { endpoint: json.endpoint, p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' };
}

/**
 * Aktifkan: izin browser -> langganan push -> simpan ke server.
 * Jika server gagal menyimpan, langganan lokal dilepas lagi agar status tidak tidak sinkron.
 */
export async function enableWebPush(publicKey: string): Promise<WebNotificationStatus> {
  if (!publicKey) throw new Error('Server belum mengaktifkan Web Push. Hubungi admin untuk mengatur kunci VAPID.');
  if (!isWebPushSupported()) throw new Error('Browser ini belum mendukung Web Push.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Izin notifikasi di browser belum diberikan. Izinkan notifikasi untuk situs ini lalu coba lagi.');
  }
  const registration = await navigator.serviceWorker.register('/healty-push-sw.js');
  const subscription = (await registration.pushManager.getSubscription()) ?? await registration.pushManager.subscribe({
    userVisibleOnly: true, applicationServerKey: decodeVapidKey(publicKey),
  });
  const response = await fetch('/api/healty/notifications/web-subscription', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(subscriptionBody(subscription)),
  });
  if (!response.ok) {
    await subscription.unsubscribe().catch(() => undefined);
    throw await parseError(response);
  }
  return { ...(await response.json() as WebNotificationStatus), this_browser_subscribed: true };
}

/**
 * Matikan: hapus baris langganan di server, lalu lepas langganan di browser.
 * Jika browser ini tidak punya langganan, cukup matikan Web Push di server.
 */
export async function disableWebPush(): Promise<WebNotificationStatus> {
  const subscription = await getBrowserPushSubscription();
  if (!subscription) {
    const response = await fetch('/api/healty/notifications/preferences', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ web_enabled: false }),
    });
    if (!response.ok) throw await parseError(response);
    return { ...(await response.json() as WebNotificationStatus), this_browser_subscribed: false };
  }
  const response = await fetch('/api/healty/notifications/web-subscription', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(subscriptionBody(subscription)),
  });
  if (!response.ok) throw await parseError(response);
  await subscription.unsubscribe().catch(() => undefined);
  return { ...(await response.json() as WebNotificationStatus), this_browser_subscribed: false };
}

/** Tes sungguhan: server mengirim push ke browser ini. Bukan notifikasi lokal. */
export async function sendWebPushTest(): Promise<WebPushTestResult> {
  const response = await fetch('/api/healty/notifications/web-test', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
  });
  if (!response.ok) throw await parseError(response);
  return await response.json() as WebPushTestResult;
}
