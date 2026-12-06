const key = 'healty-pending-soap-token';

export function readPendingSoapToken(): string {
  try { return window.sessionStorage.getItem(key) || ''; } catch { return ''; }
}

export function writePendingSoapToken(token: string): void {
  try { window.sessionStorage.setItem(key, token); } catch { /* storage unavailable */ }
}

export function clearPendingSoapToken(): void {
  try { window.sessionStorage.removeItem(key); } catch { /* storage unavailable */ }
}
