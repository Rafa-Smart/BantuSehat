import type { ScanChatHandoff } from '@/domain/scanner/scan-chat-handoff';

export {
  buildEarlyDetectionChatHandoff,
  buildLabChatHandoff,
  buildSkinChatHandoff,
  buildWoundChatHandoff,
  type EarlyDetectionHandoffInput,
  type ScanChatHandoff,
} from '@/domain/scanner/scan-chat-handoff';

const STORAGE_KEY = 'healty.scan-chat-handoff.v1';
const MAX_AGE_MS = 15 * 60 * 1000;

export function writeScanChatHandoff(handoff: Omit<ScanChatHandoff, 'createdAt'>): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
    ...handoff,
    createdAt: Date.now(),
  } satisfies ScanChatHandoff));
}

export function consumeScanChatHandoff(): ScanChatHandoff | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(STORAGE_KEY);
  window.sessionStorage.removeItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<ScanChatHandoff>;
    if (
      typeof value.prompt !== 'string' || !value.prompt.trim() ||
      typeof value.referralSource !== 'string' || !value.referralSource.trim() ||
      typeof value.createdAt !== 'number' || Date.now() - value.createdAt > MAX_AGE_MS
    ) {
      return null;
    }
    return value as ScanChatHandoff;
  } catch {
    return null;
  }
}
