const KEY = 'healty_high_contrast_v1';
export const CONTRAST_CHANGED_EVENT = 'healty:contrast-changed';

export function readHighContrast(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeHighContrast(enabled: boolean): void {
  try {
    window.localStorage.setItem(KEY, String(enabled));
  } catch {
    // The current page still receives the visual change when storage is unavailable.
  }
  window.dispatchEvent(new CustomEvent<boolean>(CONTRAST_CHANGED_EVENT, { detail: enabled }));
}
