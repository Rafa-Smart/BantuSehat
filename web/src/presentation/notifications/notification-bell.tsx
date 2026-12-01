'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  NOTIFICATIONS_CHANGED_EVENT,
  runSmartEngagementAnalysis,
  type NotificationCategory,
  type NotificationChannel,
  type SystemNotificationItem,
} from '@/data/notifications/notification-center-store';

function getBadgeStyle(channel: NotificationChannel, category: NotificationCategory): {
  label: string;
  classes: string;
} {
  if (channel === 'telegram') {
    return {
      label: 'Telegram',
      classes: 'bg-sky-50 text-sky-800 border-sky-200',
    };
  }
  if (category === 'medication') {
    return {
      label: 'Pengingat Obat',
      classes: 'bg-teal-50 text-teal-800 border-teal-200',
    };
  }
  if (category === 'community') {
    return {
      label: 'Komunitas',
      classes: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    label: 'Sistem',
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  };
}

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<SystemNotificationItem[]>([]);

  useEffect(() => {
    const sync = () => {
      setItems(listNotifications());
    };
    const initTimer = window.setTimeout(sync, 0);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, sync);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, sync);
    };
  }, []);

  const unreadCount = items.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
        aria-expanded={open}
        className="relative flex min-h-10 min-w-10 items-center justify-center rounded-full bg-white/90 px-2.5 text-navy-800 ring-1 ring-slate-200/80 shadow-xs hover:bg-sky-50 transition-colors cursor-pointer"
      >
        <span aria-hidden="true" className="text-base leading-none">
          🔔
        </span>
        {unreadCount > 0 ? (
          <span className="ml-1 inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Pusat Notifikasi Sistem & Telegram"
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-3xl border border-slate-200 bg-white/95 backdrop-blur-xl shadow-xl z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-xs font-extrabold text-navy-900">Pusat Notifikasi</p>
              <p className="text-[11px] text-slate-500">
                Sistem, Pengingat Obat, Komunitas &amp; Telegram
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  runSmartEngagementAnalysis();
                  setItems(listNotifications());
                }}
                className="text-[11px] font-bold text-sky-700 hover:underline cursor-pointer"
              >
                Analisis
              </button>
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={() => markAllNotificationsRead()}
                  className="text-[11px] font-bold text-slate-600 hover:underline cursor-pointer"
                >
                  Baca Semua
                </button>
              ) : null}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Belum ada notifikasi. Aktifkan preferensi notifikasi di{' '}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    router.push('/app/pengaturan');
                  }}
                  className="font-bold text-sky-700 hover:underline cursor-pointer"
                >
                  Profil &amp; Pengaturan
                </button>
                .
              </div>
            ) : (
              items.map((item) => {
                const badge = getBadgeStyle(item.channel, item.category);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      markNotificationRead(item.id);
                      setOpen(false);
                      if (item.href) {
                        router.push(item.href);
                      }
                    }}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                      item.read ? 'opacity-70' : 'bg-sky-50/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                      {!item.read ? (
                        <span className="h-2 w-2 rounded-full bg-sky-600" />
                      ) : null}
                    </div>
                    <p className="text-xs font-bold text-navy-900 leading-snug">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                      {item.message}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
