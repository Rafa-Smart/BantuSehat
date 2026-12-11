import { afterEach, describe, expect, it, vi } from 'vitest';
import { localDateISO } from '@/domain/entities/reminder';
import { scheduleLocalReminder } from '@/data/reminders/local-reminder-store';
import { loadParityCases } from './parity-fixtures';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k: string) => data.get(k) ?? null,
    key: (i: number) => [...data.keys()][i] ?? null,
    removeItem: (k: string) => void data.delete(k),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
  } as Storage;
}

afterEach(() => vi.unstubAllGlobals());

describe('parity: reminder_defaults (scheduleLocalReminder)', () => {
  for (const c of loadParityCases('reminder_defaults')) {
    it(`${c.file}: ${c.description}`, () => {
      vi.stubGlobal('localStorage', memoryStorage());
      const i = c.input as { times: string[]; source: string | null; start_date: string | null };
      const expected = c.expected as { times: string[]; source: string; start_date: string };
      const reminder = scheduleLocalReminder({
        title: 'Obat uji',
        type: 'medication',
        times: i.times,
        source: (i.source ?? undefined) as never,
        startDate: i.start_date ?? undefined,
      });
      expect(reminder.times).toEqual(expected.times);
      expect(reminder.source).toBe(expected.source);
      expect(reminder.startDate).toBe(expected.start_date === 'today' ? localDateISO() : expected.start_date);
    });
  }
});
