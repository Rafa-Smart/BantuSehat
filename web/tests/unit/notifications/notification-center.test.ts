import { beforeEach, describe, expect, it } from 'vitest';
import {
  getUnvisitedFeatures,
  listNotifications,
  markAllNotificationsRead,
  pushNotification,
  readNotificationPreferences,
  recordFeatureVisit,
  runSmartEngagementAnalysis,
  simulateInactiveDays,
  TRACKABLE_FEATURES,
  writeNotificationPreferences,
} from '@/data/notifications/notification-center-store';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => {
      map.clear();
    },
  };
}

describe('NotificationCenterStore (System vs Telegram & Smart Engagement)', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: storage,
      dispatchEvent: () => true,
    };
  });

  it('separates app/system preferences from telegram preferences', () => {
    const initial = readNotificationPreferences();
    expect(initial.app.engagement).toBe(true);
    expect(initial.telegram.engagement).toBe(false);

    writeNotificationPreferences({
      app: { medication: true, community: false, engagement: true },
      telegram: { medication: true, community: true, engagement: true },
    });

    const updated = readNotificationPreferences();
    expect(updated.app.community).toBe(false);
    expect(updated.telegram.community).toBe(true);
    expect(updated.telegram.engagement).toBe(true);
  });

  it('detects unvisited features and 2-day inactivity engagement notifications', () => {
    recordFeatureVisit('/app/skrining');
    const unvisited = getUnvisitedFeatures();
    expect(unvisited.length).toBe(TRACKABLE_FEATURES.length - 1);
    expect(unvisited.some((f) => f.key === 'skrining')).toBe(false);

    simulateInactiveDays(2);
    const created = runSmartEngagementAnalysis();

    expect(created.some((n) => n.channel === 'system' && n.category === 'engagement')).toBe(true);
    expect(created.some((n) => n.title.includes('2 hari belum buka'))).toBe(true);
    expect(created.some((n) => n.title.includes('Kamu belum pernah buka fitur'))).toBe(true);
  });

  it('distinguishes community notifications from system notifications and marks all read', () => {
    pushNotification({
      channel: 'system',
      category: 'community',
      title: '[Komunitas] Topik Baru',
      message: 'Diskusi kesehatan baru tersedia.',
      href: '/app/komunitas',
    });
    pushNotification({
      channel: 'telegram',
      category: 'medication',
      title: 'Terkirim ke Telegram',
      message: 'Pengingat obat dikirim ke Telegram.',
    });

    const items = listNotifications();
    expect(items.length).toBe(2);
    expect(items[0]?.channel).toBe('telegram');
    expect(items[1]?.category).toBe('community');

    markAllNotificationsRead();
    expect(listNotifications().every((n) => n.read)).toBe(true);
  });
});
