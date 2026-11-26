const NAV_COLLAPSED_KEY = 'healty-nav-collapsed';

export function readNavCollapsed(): boolean {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return false;
    }
    return globalThis.localStorage.getItem(NAV_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeNavCollapsed(collapsed: boolean): void {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      globalThis.localStorage.setItem(NAV_COLLAPSED_KEY, String(collapsed));
    }
  } catch {
    // Preferensi hanya berlaku selama sesi ini.
  }
}
