import { afterEach, describe, expect, it } from 'vitest';
import {
  LEGACY_STORAGE_KEY_REMINDERS,
  readAdherenceLogs,
  readPatientReminders,
  scheduleLocalReminder,
  writeAdherenceLogs,
  writePatientReminders,
} from '@/data/reminders/local-reminder-store';
import {
  LOCAL_STORAGE_ICE_KEY,
  readIceProfile,
  saveIceProfile,
} from '@/data/sos/ice-profile-store';
import { DEFAULT_ICE_PROFILE } from '@/domain/entities/emergency-ice';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return store;
}

describe('local-reminder-store & ice-profile-store', () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'localStorage');
  });

  it('menjadwalkan pengingat ke v1 dan legacy key sekaligus', () => {
    const backing = installMemoryLocalStorage();
    const created = scheduleLocalReminder({
      title: 'Minum Paracetamol',
      type: 'medication',
      times: ['08:00', '20:00'],
      instructions: 'Sesudah makan',
    });

    expect(created.title).toBe('Minum Paracetamol');
    expect(created.id).toMatch(/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i);
    expect(created.enabled).toBe(true);
    expect(readPatientReminders()).toHaveLength(1);
    const legacy = JSON.parse(backing.get(LEGACY_STORAGE_KEY_REMINDERS) || '[]');
    expect(legacy).toHaveLength(1);
    expect(legacy[0].title).toBe('Minum Paracetamol');
  });

  it('membaca dan menulis adherence log secara aman walau JSON rusak', () => {
    const backing = installMemoryLocalStorage();
    backing.set('healty_reminders_v1', '{broken-json');
    expect(readPatientReminders()).toEqual([]);

    expect(writePatientReminders([])).toBe(true);
    expect(
      writeAdherenceLogs([
        {
          id: 'log-1',
          reminderId: 'rem-1',
          reminderTitle: 'Cuci Luka',
          actionDateIso: '2026-11-25',
          actionTime: '09:00',
          status: 'taken',
        },
      ]),
    ).toBe(true);
    expect(readAdherenceLogs()).toHaveLength(1);
  });

  it('membaca default ICE profile dan menyimpan perubahan ke localStorage', () => {
    expect(readIceProfile().fullName).toBe(DEFAULT_ICE_PROFILE.fullName);
    const backing = installMemoryLocalStorage();
    const saved = saveIceProfile({
      ...DEFAULT_ICE_PROFILE,
      fullName: 'Budi Santoso',
      bloodType: 'O (Rhesus +)',
    });
    expect(saved.fullName).toBe('Budi Santoso');
    expect(backing.has(`${LOCAL_STORAGE_ICE_KEY}:guest`)).toBe(true);
    expect(readIceProfile().bloodType).toBe('O (Rhesus +)');
  });
});
