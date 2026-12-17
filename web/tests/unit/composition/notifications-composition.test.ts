import { describe, expect, it } from 'vitest';
import * as composition from '@/composition/notifications';
import * as center from '@/data/notifications/notification-center-store';
import * as webPush from '@/data/notifications/web-push-client';

const FROM_CENTER = [
  'listNotifications',
  'markAllNotificationsRead',
  'markNotificationRead',
  'NOTIFICATIONS_CHANGED_EVENT',
  'readNotificationPreferences',
  'recordFeatureVisit',
  'runSmartEngagementAnalysis',
  'writeNotificationPreferences',
] as const;
const FROM_WEB_PUSH = [
  'disableWebPush',
  'enableWebPush',
  'getWebNotificationStatus',
  'isWebPushSupported',
  'sendWebPushTest',
] as const;

describe('composition notifikasi', () => {
  it('meneruskan store pusat notifikasi yang sama persis', () => {
    for (const name of FROM_CENTER) expect(composition[name], name).toBe(center[name]);
  });

  it('meneruskan klien web push yang sama persis', () => {
    for (const name of FROM_WEB_PUSH) expect(composition[name], name).toBe(webPush[name]);
  });

  it('tidak mengekspor nama lain', () => {
    expect(Object.keys(composition).sort()).toEqual([...FROM_CENTER, ...FROM_WEB_PUSH].sort());
  });
});
