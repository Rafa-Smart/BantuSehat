const ONBOARDING_STORAGE_KEY = 'bantusehat_onboarding_seen_v1';

export function markOnboardingSeen(): void {
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
  } catch {
    // Private browsing may disable storage.
  }
}
