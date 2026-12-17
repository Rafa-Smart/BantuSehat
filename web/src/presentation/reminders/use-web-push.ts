'use client';

import { useEffect, useState } from 'react';
import { enableWebPush, getWebNotificationStatus } from '@/composition/notifications';

export function useWebPush(showToast: (message: string) => void) {
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const [webNotificationsEnabled, setWebNotificationsEnabledState] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      if (typeof Notification !== 'undefined') setNotificationPermission(Notification.permission);
    });
  }, []);

  useEffect(() => {
    void getWebNotificationStatus()
      .then((status) => setWebNotificationsEnabledState(Boolean(status.web_enabled && status.this_browser_subscribed && status.push_configured)))
      .catch(() => {});
  }, []);

  const requestNotifications = async () => {
    try {
      const status = await getWebNotificationStatus();
      const updated = await enableWebPush(status.vapid_public_key);
      setWebNotificationsEnabledState(Boolean(updated.web_enabled && updated.this_browser_subscribed && updated.push_configured));
      setNotificationPermission(Notification.permission);
      showToast('Notifikasi web push aktif pada browser ini.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Browser tidak dapat mengaktifkan notifikasi.');
    }
  };

  return { notificationPermission, webNotificationsEnabled, requestNotifications };
}
