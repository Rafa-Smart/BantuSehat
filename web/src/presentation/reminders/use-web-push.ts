'use client';

import { useEffect, useState } from 'react';
import { getWebNotificationStatus, setWebNotificationsEnabled } from '@/composition/notifications';

export function useWebPush(showToast: (message: string) => void) {
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const [webNotificationsEnabled, setWebNotificationsEnabledState] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      if (typeof Notification !== 'undefined') setNotificationPermission(Notification.permission);
    });
  }, []);

  useEffect(() => {
    void getWebNotificationStatus().then((status) => setWebNotificationsEnabledState(status.web_enabled && Boolean(status.this_browser_subscribed))).catch(() => {});
  }, []);

  const requestNotifications = async () => {
    try {
      const status = await getWebNotificationStatus();
      const updated = await setWebNotificationsEnabled(true, status.vapid_public_key);
      setWebNotificationsEnabledState(updated.web_enabled && Boolean(updated.this_browser_subscribed));
      setNotificationPermission(Notification.permission);
      showToast('Notifikasi web push aktif pada browser ini.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Browser tidak dapat mengaktifkan notifikasi.');
    }
  };

  return { notificationPermission, webNotificationsEnabled, requestNotifications };
}
