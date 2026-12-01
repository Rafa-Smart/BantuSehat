export type NotificationChannel = 'system' | 'telegram';
export type NotificationCategory = 'medication' | 'community' | 'engagement';

export interface ChannelCategoryPrefs {
  medication: boolean;
  community: boolean;
  engagement: boolean;
}

export interface AppNotificationPreferences {
  app: ChannelCategoryPrefs;
  telegram: ChannelCategoryPrefs;
}

export interface SystemNotificationItem {
  id: string;
  channel: NotificationChannel;
  category: NotificationCategory;
  title: string;
  message: string;
  href?: string;
  createdAt: string;
  read: boolean;
}

export interface TrackableFeature {
  key: string;
  path: string;
  label: string;
  hint: string;
}

export interface FeatureActivityState {
  lastAppOpenAt: string | null;
  previousAppOpenAt: string | null;
  visitedFeatures: Record<string, string>;
}

export const TRACKABLE_FEATURES: TrackableFeature[] = [
  {
    key: 'skrining',
    path: '/app/skrining',
    label: 'Skrining Gejala',
    hint: 'Cek risiko gejala awal & pemeriksaan mandiri sebelum ke dokter.',
  },
  {
    key: 'chat',
    path: '/app/chat',
    label: 'Chat AI Klinis',
    hint: 'Tanya keluhan kesehatan & dapatkan panduan pertolongan pertama berbasis Kemenkes.',
  },
  {
    key: 'pindai',
    path: '/app/pindai',
    label: 'Pindai Lab, Kulit & Luka',
    hint: 'Unggah hasil lab, foto kulit, atau luka untuk analisis awal.',
  },
  {
    key: 'radar',
    path: '/app/radar',
    label: 'Radar Faskes & Direktori Obat',
    hint: 'Cari apotek, RS terdekat, serta katalog obat BPOM & OpenFDA.',
  },
  {
    key: 'catatan',
    path: '/app/catatan',
    label: 'Catatan SOAP & Rujukan',
    hint: 'Lihat riwayat ringkasan klinis terstruktur untuk konsultasi dokter.',
  },
  {
    key: 'komunitas',
    path: '/app/komunitas',
    label: 'Komunitas Kesehatan',
    hint: 'Ikuti diskusi, tips pemulihan, dan tanya jawab bersama komunitas.',
  },
  {
    key: 'pengingat',
    path: '/app/pengingat',
    label: 'Pengingat Obat & Luka',
    hint: 'Atur jadwal minum obat dan perawatan luka agar tidak terlewat.',
  },
];

const PREFS_KEY = 'healty_notification_prefs_v1';
const ACTIVITY_KEY = 'healty_feature_activity_v1';
const FEED_KEY = 'healty_system_notifications_v1';
export const NOTIFICATIONS_CHANGED_EVENT = 'healty:notifications-changed';

const DEFAULT_PREFS: AppNotificationPreferences = {
  app: { medication: true, community: true, engagement: true },
  telegram: { medication: true, community: true, engagement: false },
};

function safeStorageGet(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota errors
  }
}

function emitNotificationsChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED_EVENT));
}

export function readNotificationPreferences(): AppNotificationPreferences {
  const raw = safeStorageGet(PREFS_KEY);
  if (!raw) return DEFAULT_PREFS;
  try {
    const parsed = JSON.parse(raw) as Partial<AppNotificationPreferences>;
    return {
      app: {
        medication: parsed.app?.medication ?? DEFAULT_PREFS.app.medication,
        community: parsed.app?.community ?? DEFAULT_PREFS.app.community,
        engagement: parsed.app?.engagement ?? DEFAULT_PREFS.app.engagement,
      },
      telegram: {
        medication: parsed.telegram?.medication ?? DEFAULT_PREFS.telegram.medication,
        community: parsed.telegram?.community ?? DEFAULT_PREFS.telegram.community,
        engagement: parsed.telegram?.engagement ?? DEFAULT_PREFS.telegram.engagement,
      },
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writeNotificationPreferences(prefs: AppNotificationPreferences): void {
  safeStorageSet(PREFS_KEY, JSON.stringify(prefs));
  emitNotificationsChanged();
}

export function readFeatureActivity(): FeatureActivityState {
  const raw = safeStorageGet(ACTIVITY_KEY);
  if (!raw) {
    return { lastAppOpenAt: null, previousAppOpenAt: null, visitedFeatures: {} };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<FeatureActivityState>;
    return {
      lastAppOpenAt: typeof parsed.lastAppOpenAt === 'string' ? parsed.lastAppOpenAt : null,
      previousAppOpenAt:
        typeof parsed.previousAppOpenAt === 'string' ? parsed.previousAppOpenAt : null,
      visitedFeatures:
        parsed.visitedFeatures && typeof parsed.visitedFeatures === 'object'
          ? parsed.visitedFeatures
          : {},
    };
  } catch {
    return { lastAppOpenAt: null, previousAppOpenAt: null, visitedFeatures: {} };
  }
}

export function recordFeatureVisit(path: string, now = new Date()): FeatureActivityState {
  const current = readFeatureActivity();
  const nowIso = now.toISOString();
  const matched = TRACKABLE_FEATURES.find(
    (f) => path === f.path || path.startsWith(`${f.path}/`),
  );

  const shouldRotatePrevious =
    !current.lastAppOpenAt ||
    now.getTime() - new Date(current.lastAppOpenAt).getTime() > 1000 * 60 * 30;

  const next: FeatureActivityState = {
    lastAppOpenAt: nowIso,
    previousAppOpenAt: shouldRotatePrevious
      ? (current.lastAppOpenAt ?? nowIso)
      : current.previousAppOpenAt,
    visitedFeatures: matched
      ? { ...current.visitedFeatures, [matched.key]: nowIso }
      : current.visitedFeatures,
  };
  safeStorageSet(ACTIVITY_KEY, JSON.stringify(next));
  return next;
}

export function simulateInactiveDays(days: number): FeatureActivityState {
  const current = readFeatureActivity();
  const pastIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const next: FeatureActivityState = {
    ...current,
    previousAppOpenAt: pastIso,
  };
  safeStorageSet(ACTIVITY_KEY, JSON.stringify(next));
  return next;
}

export function listNotifications(): SystemNotificationItem[] {
  const raw = safeStorageGet(FEED_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as SystemNotificationItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveNotifications(items: SystemNotificationItem[]): void {
  safeStorageSet(FEED_KEY, JSON.stringify(items.slice(0, 40)));
  emitNotificationsChanged();
}

export function pushNotification(
  item: Omit<SystemNotificationItem, 'id' | 'createdAt' | 'read'>,
): SystemNotificationItem {
  const existing = listNotifications();
  const created: SystemNotificationItem = {
    ...item,
    id: `${item.channel}-${item.category}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    read: false,
  };
  saveNotifications([created, ...existing]);
  void dispatchBrowserNotification(created.title, created.message);
  return created;
}

export function markNotificationRead(id: string): void {
  const next = listNotifications().map((n) => (n.id === id ? { ...n, read: true } : n));
  saveNotifications(next);
}

export function markAllNotificationsRead(): void {
  const next = listNotifications().map((n) => ({ ...n, read: true }));
  saveNotifications(next);
}

export function getUnvisitedFeatures(
  activity: FeatureActivityState = readFeatureActivity(),
): TrackableFeature[] {
  return TRACKABLE_FEATURES.filter((f) => !activity.visitedFeatures[f.key]);
}

export function runSmartEngagementAnalysis(
  now = new Date(),
): SystemNotificationItem[] {
  const prefs = readNotificationPreferences();
  if (!prefs.app.engagement) return [];

  const activity = readFeatureActivity();
  const existing = listNotifications();
  const created: SystemNotificationItem[] = [];

  if (activity.previousAppOpenAt) {
    const diffDays = Math.floor(
      (now.getTime() - new Date(activity.previousAppOpenAt).getTime()) /
        (1000 * 60 * 60 * 24),
    );
    const hasUnreadInactivity = existing.some(
      (n) => !n.read && n.category === 'engagement' && n.title.includes('hari belum buka'),
    );
    if (diffDays >= 2 && !hasUnreadInactivity) {
      created.push(
        pushNotification({
          channel: 'system',
          category: 'engagement',
          title: `Wah, kamu sudah ${diffDays} hari belum buka BantuSehat nih!`,
          message:
            'Yuk luangkan 1 menit untuk cek jadwal pengingat obat dan pantau kondisi kesehatanmu hari ini.',
          href: '/app/pengingat',
        }),
      );
    }
  }

  const unvisited = getUnvisitedFeatures(activity);
  const target = unvisited[0];
  if (target) {
    const alreadyPrompted = existing.some(
      (n) => !n.read && n.category === 'engagement' && n.href === target.path,
    );
    if (!alreadyPrompted) {
      created.push(
        pushNotification({
          channel: 'system',
          category: 'engagement',
          title: `Kamu belum pernah buka fitur ${target.label}`,
          message: target.hint,
          href: target.path,
        }),
      );
    }
  }

  return created;
}

export async function dispatchBrowserNotification(
  title: string,
  body: string,
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission === 'granted') {
    new Notification(title, { body });
    return true;
  }
  return false;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.requestPermission();
}
