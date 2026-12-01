'use client';

import { useEffect, useState } from 'react';
import {
  getUnvisitedFeatures,
  pushNotification,
  readFeatureActivity,
  readNotificationPreferences,
  requestBrowserNotificationPermission,
  runSmartEngagementAnalysis,
  simulateInactiveDays,
  TRACKABLE_FEATURES,
  writeNotificationPreferences,
  type AppNotificationPreferences,
  type FeatureActivityState,
} from '@/data/notifications/notification-center-store';
import { CheckCircleIcon } from '../components/icons';

export function NotificationPreferencesCard() {
  const [prefs, setPrefs] = useState<AppNotificationPreferences>(() =>
    readNotificationPreferences(),
  );
  const [activity, setActivity] = useState<FeatureActivityState>(() =>
    readFeatureActivity(),
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [browserPerm, setBrowserPerm] = useState<string>('default');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const timer = window.setTimeout(() => {
        setBrowserPerm(Notification.permission);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  const updatePref = (
    channel: 'app' | 'telegram',
    key: 'medication' | 'community' | 'engagement',
  ) => {
    const next: AppNotificationPreferences = {
      ...prefs,
      [channel]: {
        ...prefs[channel],
        [key]: !prefs[channel][key],
      },
    };
    setPrefs(next);
    writeNotificationPreferences(next);
    setFeedback('Preferensi notifikasi diperbarui.');
  };

  const unvisited = getUnvisitedFeatures(activity);
  const visitedCount = TRACKABLE_FEATURES.length - unvisited.length;

  return (
    <section
      aria-labelledby="notification-preferences-heading"
      className="lg:col-span-12 bg-white/85 backdrop-blur-xl border border-indigo-200/80 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-800">
            Notifikasi Sistem &amp; Telegram
          </span>
          <h3
            id="notification-preferences-heading"
            className="text-lg font-extrabold text-navy-800 mt-1.5"
          >
            Pusat Preferensi Notifikasi (Aplikasi vs Telegram)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
            Atur secara terpisah notifikasi yang masuk ke <strong>Sistem Aplikasi</strong> dan{' '}
            <strong>Telegram Bot</strong>: pengingat obat, postingan komunitas baru, serta analisa pintar fitur yang belum dibuka.
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            const perm = await requestBrowserNotificationPermission();
            setBrowserPerm(perm);
            setFeedback(
              perm === 'granted'
                ? 'Izin notifikasi browser aktif!'
                : 'Notifikasi tetap tampil di ikon lonceng aplikasi.',
            );
          }}
          className="rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3.5 py-2 text-xs font-bold text-indigo-800 transition-colors cursor-pointer"
        >
          {browserPerm === 'granted'
            ? '✓ Notif Browser Aktif'
            : 'Aktifkan Notif Browser'}
        </button>
      </div>

      {feedback ? (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
          <CheckCircleIcon size={16} className="text-emerald-700 shrink-0" />
          <span>{feedback}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Channel 1: Notifikasi Aplikasi / Sistem */}
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3">
          <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-900">
            1. Notifikasi Aplikasi &amp; Sistem (In-App + Browser)
          </p>

          {(
            [
              ['medication', 'Pengingat Obat & Perawatan Luka', 'Muncul di lonceng aplikasi & browser saat jadwal tiba.'],
              ['community', 'Postingan & Balasan Komunitas', 'Notifikasi ketika ada diskusi baru di Komunitas Kesehatan.'],
              ['engagement', 'Analisa Fitur Belum Dibuka & Tidak Aktif 2 Hari', 'Pengingat pintar jika Anda 2+ hari tidak membuka aplikasi atau belum mencoba fitur tertentu.'],
            ] as const
          ).map(([key, title, desc]) => (
            <label
              key={`app-${key}`}
              className="flex items-start justify-between gap-3 rounded-xl bg-white/90 border border-slate-200/80 p-3 cursor-pointer"
            >
              <div>
                <p className="text-xs font-bold text-navy-900">{title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{desc}</p>
              </div>
              <input
                type="checkbox"
                checked={prefs.app[key]}
                onChange={() => updatePref('app', key)}
                className="mt-1 h-4 w-4 accent-indigo-600"
              />
            </label>
          ))}
        </div>

        {/* Channel 2: Notifikasi Telegram */}
        <div className="rounded-2xl border border-sky-100 bg-sky-50/40 p-4 space-y-3">
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
            2. Notifikasi via Telegram Bot
          </p>

          {(
            [
              ['medication', 'Pengingat Obat & Luka ke Telegram', 'Kirim pengingat dosis & perawatan luka otomatis ke chat Telegram.'],
              ['community', 'Info Postingan Baru Komunitas', 'Kirim ringkasan topik komunitas terbaru ke Telegram.'],
              ['engagement', 'Pengingat Sistem & Rekomendasi Fitur', 'Kirim sapaan jika lama tidak membuka BantuSehat.'],
            ] as const
          ).map(([key, title, desc]) => (
            <label
              key={`tg-${key}`}
              className="flex items-start justify-between gap-3 rounded-xl bg-white/90 border border-slate-200/80 p-3 cursor-pointer"
            >
              <div>
                <p className="text-xs font-bold text-navy-900">{title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{desc}</p>
              </div>
              <input
                type="checkbox"
                checked={prefs.telegram[key]}
                onChange={() => updatePref('telegram', key)}
                className="mt-1 h-4 w-4 accent-sky-600"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Analisa Fitur & Uji Notifikasi Langsung */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-navy-900">
              Analisa Fitur &amp; Uji Notifikasi Sistem ({visitedCount}/{TRACKABLE_FEATURES.length} fitur pernah dibuka)
            </p>
            <p className="text-[11px] text-slate-500">
              {unvisited.length > 0
                ? `Belum dibuka: ${unvisited.map((f) => f.label).join(', ')}`
                : 'Semua fitur utama BantuSehat sudah pernah Anda buka.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const created = runSmartEngagementAnalysis();
                setActivity(readFeatureActivity());
                setFeedback(
                  created.length > 0
                    ? `${created.length} notifikasi sistem ditambahkan ke lonceng notifikasi!`
                    : 'Notifikasi analisa fitur sudah ada di lonceng Anda.',
                );
              }}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              Uji Notif Analisa Fitur
            </button>
            <button
              type="button"
              onClick={() => {
                simulateInactiveDays(2);
                const created = runSmartEngagementAnalysis();
                setActivity(readFeatureActivity());
                setFeedback(
                  created.length > 0
                    ? 'Simulasi tidak aktif 2 hari berhasil — cek ikon lonceng di atas!'
                    : 'Notifikasi pengingat 2 hari sudah muncul di ikon lonceng.',
                );
              }}
              className="rounded-xl bg-white hover:bg-slate-100 border border-slate-300 px-3 py-1.5 text-xs font-bold text-navy-800 cursor-pointer"
            >
              Simulasikan 2 Hari Tidak Buka
            </button>
            <button
              type="button"
              onClick={() => {
                pushNotification({
                  channel: 'system',
                  category: 'community',
                  title: '[Komunitas] Diskusi Baru: Tips Pemulihan Luka & Nutrisi',
                  message: 'Ada postingan baru di Komunitas Kesehatan yang mungkin relevan untuk Anda.',
                  href: '/app/komunitas',
                });
                setFeedback('Notifikasi komunitas berhasil dikirim ke lonceng aplikasi!');
              }}
              className="rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 text-xs font-bold text-amber-900 cursor-pointer"
            >
              Uji Notif Komunitas
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
