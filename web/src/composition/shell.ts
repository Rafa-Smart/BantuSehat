// Titik rakit shell aplikasi: preferensi tampilan, onboarding, dan tautan distribusi APK Android.
export { CONTRAST_CHANGED_EVENT, readHighContrast, writeHighContrast } from '@/data/shell/contrast-preferences';
export { readNavCollapsed, writeNavCollapsed } from '@/data/shell/nav-preferences';
export { markOnboardingSeen } from '@/data/onboarding/onboarding-store';
export { fetchAndroidDownloadLinks, type AndroidDownloadLinks } from '@/data/distribution/android-apk-url';

/** Halaman unduh; tautan APK sebenarnya diambil dari tabel Supabase di halaman ini. */
export const ANDROID_DOWNLOAD_PAGE = '/unduh';
export { claimReminderSync, clearSessionGate, isGatePassed, loadSessionGate, readSessionGate, SessionGateUnauthenticated, type SessionGate } from '@/data/session/session-gate';
