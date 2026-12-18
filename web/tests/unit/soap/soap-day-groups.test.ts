import { describe, expect, it } from 'vitest';
import { formatSoapDayLabel, groupSoapByDay } from '@/domain/soap/soap-day-groups';

const rec = (id: string, created_at: string) => ({ record_id: id, created_at });

describe('groupSoapByDay', () => {
  it('groups records by local day, newest day first, timeline oldest first', () => {
    const groups = groupSoapByDay([
      rec('a', new Date(2026, 11, 16, 9, 0).toISOString()),
      rec('c', new Date(2026, 11, 17, 15, 21).toISOString()),
      rec('b', new Date(2026, 11, 17, 8, 5).toISOString()),
    ]);
    expect(groups.map((g) => g.dayKey)).toEqual(['2026-12-17', '2026-12-16']);
    expect(groups[0]?.items.map((r) => r.record_id)).toEqual(['b', 'c']);
    expect(groups[1]?.items.map((r) => r.record_id)).toEqual(['a']);
  });

  it('puts records with invalid timestamps in a last group', () => {
    const groups = groupSoapByDay([rec('x', 'bukan-tanggal'), rec('y', new Date(2026, 11, 17).toISOString())]);
    expect(groups.map((g) => g.dayKey)).toEqual(['2026-12-17', '']);
    expect(formatSoapDayLabel('')).toBe('Tanggal tidak diketahui');
  });

  it('formats the group label in Indonesian', () => {
    expect(formatSoapDayLabel('2026-12-17')).toBe('17 Desember 2026');
  });
});
