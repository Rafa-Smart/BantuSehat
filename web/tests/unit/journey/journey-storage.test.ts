import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  appendScanToJourney,
  createJourneyFromScreening,
  isJourneyExpired,
  sanitizeInternalAppHref,
} from '@/domain/entities/clinical-journey';
import {
  clearActiveJourney,
  clearScreeningDraft,
  loadScreeningDraft,
  readActiveJourney,
  saveScreeningDraft,
  writeActiveJourney,
} from '@/data/journey/journey-storage';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

describe('ClinicalJourney domain & storage', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-25T12:00:00.000Z'));
    const localStorage = createMemoryStorage();
    const sessionStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: {
        localStorage,
        sessionStorage,
        dispatchEvent: () => true,
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: originalWindow,
    });
  });

  it('validates internal /app/* routes and rejects open redirects', () => {
    expect(sanitizeInternalAppHref('/app/skrining?record=r1')).toBe('/app/skrining?record=r1');
    expect(sanitizeInternalAppHref('//evil.com')).toBeNull();
    expect(sanitizeInternalAppHref('https://evil.com/app/scan')).toBeNull();
    expect(sanitizeInternalAppHref('/masuk')).toBeNull();
  });

  it('creates journey from screening, expires after 48h, and isolates per user', () => {
    const start = new Date('2026-11-25T10:00:00.000Z');
    const journey = createJourneyFromScreening(
      {
        recordId: 'rec-1',
        moduleId: 'diabetes',
        moduleTitle: 'Deteksi Risiko Diabetes',
        riskLevel: 'high',
        score: 14,
        summaryHighlight: 'Risiko metabolik tinggi terdeteksi.',
        handoffTriggers: ['lab'],
      },
      start,
    );

    expect(isJourneyExpired(journey, start.getTime() + 47 * 3600 * 1000)).toBe(false);
    expect(isJourneyExpired(journey, start.getTime() + 49 * 3600 * 1000)).toBe(true);

    writeActiveJourney(journey, 'user-a');
    expect(readActiveJourney('user-a')?.id).toBe(journey.id);
    expect(readActiveJourney('user-b')).toBeNull();

    const updated = appendScanToJourney(
      journey,
      { tab: 'lab', recordIds: ['lab-1'], highlight: '2 nilai di luar rentang' },
      new Date('2026-11-25T10:15:00.000Z'),
    );
    writeActiveJourney(updated, 'user-a');
    expect(readActiveJourney('user-a')?.scans).toHaveLength(1);

    clearActiveJourney('user-a');
    expect(readActiveJourney('user-a')).toBeNull();
  });

  it('saves, loads, and clears screening interview drafts safely', () => {
    saveScreeningDraft('diabetes', { age: '45', thirst: 'ya' }, ['age']);
    expect(loadScreeningDraft('diabetes')).toEqual({
      answers: { age: '45', thirst: 'ya' },
      history: ['age'],
    });
    clearScreeningDraft('diabetes');
    expect(loadScreeningDraft('diabetes')).toBeNull();
  });

  it('caches parsed snapshot so consecutive readActiveJourney calls preserve Object.is identity for useSyncExternalStore', () => {
    const start = new Date('2026-11-25T10:00:00.000Z');
    const journey = createJourneyFromScreening(
      {
        recordId: 'rec-sync-1',
        moduleId: 'dyspepsia',
        moduleTitle: 'Maag & Dispepsia',
        riskLevel: 'medium',
        score: 7,
        summaryHighlight: 'Perlu evaluasi keluhan lambung.',
        handoffTriggers: [],
      },
      start,
    );

    writeActiveJourney(journey, 'user-sync');
    const first = readActiveJourney('user-sync');
    const second = readActiveJourney('user-sync');
    expect(first).not.toBeNull();
    expect(Object.is(first, second)).toBe(true);

    const updated = appendScanToJourney(
      journey,
      { tab: 'lab', recordIds: ['lab-sync'], highlight: 'Hb normal' },
      new Date('2026-11-25T10:05:00.000Z'),
    );
    writeActiveJourney(updated, 'user-sync');
    const third = readActiveJourney('user-sync');
    const fourth = readActiveJourney('user-sync');
    expect(Object.is(third, first)).toBe(false);
    expect(Object.is(third, fourth)).toBe(true);
    expect(third?.scans).toHaveLength(1);

    clearActiveJourney('user-sync');
    expect(readActiveJourney('user-sync')).toBeNull();
    expect(readActiveJourney('user-sync')).toBeNull();
  });
});
