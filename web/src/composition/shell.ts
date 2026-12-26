// Titik rakit shell aplikasi: preferensi tampilan, onboarding, dan tautan distribusi APK Android.
export { CONTRAST_CHANGED_EVENT, readHighContrast, writeHighContrast } from '@/data/shell/contrast-preferences';
export { readNavCollapsed, writeNavCollapsed } from '@/data/shell/nav-preferences';
export { markOnboardingSeen } from '@/data/onboarding/onboarding-store';
export { ANDROID_APK_URL, GITHUB_RELEASES_URL } from '@/data/distribution/android-apk-url';
export { claimReminderSync, clearSessionGate, isGatePassed, loadSessionGate, readSessionGate, SessionGateUnauthenticated, type SessionGate } from '@/data/session/session-gate';
