import {
  isJourneyExpired,
  type ClinicalJourney,
} from '@/domain/entities/clinical-journey';

const JOURNEY_KEY_PREFIX = 'healty_journey_v1';
const DRAFT_KEY_PREFIX = 'healty_screening_draft_v1';
export const JOURNEY_CHANGE_EVENT = 'healty-journey-change';

interface SnapshotCacheEntry {
  storageRef: Storage;
  raw: string | null;
  value: ClinicalJourney | null;
}

// React useSyncExternalStore mensyaratkan getSnapshot mengembalikan referensi
// objek yang identik (Object.is) selama nilai penyimpanan tidak berubah.
const snapshotCache = new Map<string, SnapshotCacheEntry>();

function resolveUserScopeKey(explicitUserKey?: string): string {
  if (explicitUserKey && explicitUserKey.trim().length > 0) {
    return `${JOURNEY_KEY_PREFIX}:${explicitUserKey.trim()}`;
  }
  if (typeof window === 'undefined') return `${JOURNEY_KEY_PREFIX}:anon`;
  try {
    const activeEmail = window.localStorage.getItem('healty-active-account-email');
    if (activeEmail && activeEmail.trim().length > 0) {
      return `${JOURNEY_KEY_PREFIX}:${activeEmail.trim().toLowerCase()}`;
    }
  } catch {
    // Abaikan bila storage diblokir
  }
  return `${JOURNEY_KEY_PREFIX}:anon`;
}

function notifyJourneyChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(JOURNEY_CHANGE_EVENT));
}

export function readActiveJourney(userKey?: string): ClinicalJourney | null {
  if (typeof window === 'undefined') return null;
  try {
    const storage = window.localStorage;
    const key = resolveUserScopeKey(userKey);
    const raw = storage.getItem(key);
    const cached = snapshotCache.get(key);

    if (cached && cached.storageRef === storage && cached.raw === raw) {
      if (cached.value && isJourneyExpired(cached.value)) {
        storage.removeItem(key);
        snapshotCache.set(key, { storageRef: storage, raw: null, value: null });
        return null;
      }
      return cached.value;
    }

    if (!raw) {
      snapshotCache.set(key, { storageRef: storage, raw: null, value: null });
      return null;
    }

    const parsed = JSON.parse(raw) as ClinicalJourney;
    if (!parsed || typeof parsed.id !== 'string' || parsed.status === 'dismissed') {
      snapshotCache.set(key, { storageRef: storage, raw, value: null });
      return null;
    }
    if (isJourneyExpired(parsed)) {
      storage.removeItem(key);
      snapshotCache.set(key, { storageRef: storage, raw: null, value: null });
      return null;
    }

    snapshotCache.set(key, { storageRef: storage, raw, value: parsed });
    return parsed;
  } catch {
    return null;
  }
}

export const getActiveJourneySnapshot = (): ClinicalJourney | null => readActiveJourney();

export const getServerJourneySnapshot = (): ClinicalJourney | null => null;

export function writeActiveJourney(journey: ClinicalJourney, userKey?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const storage = window.localStorage;
    const key = resolveUserScopeKey(userKey);
    const serialized = JSON.stringify(journey);
    storage.setItem(key, serialized);
    snapshotCache.set(key, { storageRef: storage, raw: serialized, value: journey });
    notifyJourneyChange();
  } catch {
    // Graceful degradation bila browser memblokir localStorage
  }
}

export function clearActiveJourney(userKey?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const storage = window.localStorage;
    const key = resolveUserScopeKey(userKey);
    storage.removeItem(key);
    snapshotCache.set(key, { storageRef: storage, raw: null, value: null });
    notifyJourneyChange();
  } catch {
    // Graceful degradation
  }
}

export function clearAllClinicalJourneys(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(`${JOURNEY_KEY_PREFIX}:`)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
    snapshotCache.clear();
    notifyJourneyChange();
  } catch {
    // Graceful degradation
  }
}

export function subscribeJourneyChanges(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (
      !e.key ||
      e.key.startsWith(`${JOURNEY_KEY_PREFIX}:`) ||
      e.key === 'healty-active-account-email'
    ) {
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(JOURNEY_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(JOURNEY_CHANGE_EVENT, callback);
  };
}

export function saveScreeningDraft(
  moduleId: string,
  answers: Record<string, unknown>,
  history: readonly string[],
): void {
  if (typeof window === 'undefined' || !moduleId.trim()) return;
  try {
    window.sessionStorage.setItem(
      `${DRAFT_KEY_PREFIX}:${moduleId.trim()}`,
      JSON.stringify({ answers, history }),
    );
  } catch {
    // Graceful degradation
  }
}

export function loadScreeningDraft(
  moduleId: string,
): { answers: Record<string, unknown>; history: string[] } | null {
  if (typeof window === 'undefined' || !moduleId.trim()) return null;
  try {
    const raw = window.sessionStorage.getItem(`${DRAFT_KEY_PREFIX}:${moduleId.trim()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { answers?: unknown; history?: unknown };
    if (
      !parsed ||
      typeof parsed.answers !== 'object' ||
      parsed.answers === null ||
      !Array.isArray(parsed.history)
    ) {
      return null;
    }
    return {
      answers: parsed.answers as Record<string, unknown>,
      history: parsed.history.map(String),
    };
  } catch {
    return null;
  }
}

export function clearScreeningDraft(moduleId: string): void {
  if (typeof window === 'undefined' || !moduleId.trim()) return;
  try {
    window.sessionStorage.removeItem(`${DRAFT_KEY_PREFIX}:${moduleId.trim()}`);
  } catch {
    // Graceful degradation
  }
}
