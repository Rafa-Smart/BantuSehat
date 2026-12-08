'use client';

import { ANDROID_APK_URL } from '@/data/distribution/android-apk-url';

export interface AndroidLockedAlertOptions {
  title: string;
  description: string;
  highlights?: readonly string[];
  apkDownloadUrl?: string;
}

export const ANDROID_LOCKED_ALERT_EVENT = 'healty:android-locked-alert';

/** Menampilkan modal bergaya SweetAlert untuk fitur yang hanya tersedia di aplikasi Flutter/Android. */
export function showAndroidLockedAlert(options: AndroidLockedAlertOptions): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<AndroidLockedAlertOptions>(ANDROID_LOCKED_ALERT_EVENT, {
      detail: {
        ...options,
        apkDownloadUrl: options.apkDownloadUrl ?? ANDROID_APK_URL ?? undefined,
      },
    }),
  );
}
