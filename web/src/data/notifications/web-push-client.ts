import { CSRF_HEADER } from '@/core/security/csrf';

export type WebNotificationStatus = {
  web_enabled: boolean;
  native_enabled: boolean;
  has_web_subscription: boolean;
  this_browser_subscribed?: boolean;
  vapid_public_key: string;
};

async function parseError(response: Response): Promise<Error> {
  try {
    const body = await response.json() as { detail?: string };
    if (body.detail) return new Error(body.detail);
  } catch { /* no JSON body */ }
  return new Error('Pengaturan notifikasi gagal disimpan.');
}

export async function getWebNotificationStatus(): Promise<WebNotificationStatus> {
  const response = await fetch('/api/healty/notifications/status', { cache: 'no-store' });
  if (!response.ok) throw await parseError(response);
  const status = await response.json() as WebNotificationStatus;
  if ('serviceWorker' in navigator && 'PushManager' in window) {
    try {
      const registration = await navigator.serviceWorker.getRegistration('/healty-push-sw.js');
      status.this_browser_subscribed = Boolean(await registration?.pushManager.getSubscription());
    } catch {
      status.this_browser_subscribed = false;
    }
  }
  return status;
}

function decodeVapidKey(value: string): ArrayBuffer {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const binary = atob((value + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0)).buffer;
}

export async function setWebNotificationsEnabled(enabled: boolean, publicKey: string): Promise<WebNotificationStatus> {
  if (enabled) {
    if (!publicKey) throw new Error('Web push belum dikonfigurasi di server.');
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      throw new Error('Browser ini belum mendukung web push.');
    }
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('Izin notifikasi browser belum diberikan.');
    const registration = await navigator.serviceWorker.register('/healty-push-sw.js');
    const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({
      userVisibleOnly: true, applicationServerKey: decodeVapidKey(publicKey),
    });
    const json = subscription.toJSON();
    const response = await fetch('/api/healty/notifications/web-subscription', {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ endpoint: subscription.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth }),
    });
    if (!response.ok) throw await parseError(response);
    return { ...(await response.json() as WebNotificationStatus), this_browser_subscribed: true };
  }
  const response = await fetch('/api/healty/notifications/preferences', {
    method: 'PUT',
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({ web_enabled: false }),
  });
  if (!response.ok) throw await parseError(response);
  return { ...(await response.json() as WebNotificationStatus), this_browser_subscribed: false };
}

export async function testWebPushConnection(): Promise<void> {
  const registration = await navigator.serviceWorker.ready;
  if (Notification.permission !== 'granted' || !await registration.pushManager.getSubscription()) {
    throw new Error('Aktifkan notifikasi web terlebih dahulu.');
  }
  await registration.showNotification('Tes Koneksi BantuSehat', {
    body: 'Koneksi browser aktif. Ini bukan pengingat obat.',
    tag: 'healty-test-connection',
  });
}
