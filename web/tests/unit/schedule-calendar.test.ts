import { describe, expect, it } from 'vitest';
import {
  buildMonthGrid,
  expandSlotStarts,
  groupByDay,
  MAX_SLOTS_PER_REQUEST,
  slotKindLabel,
  toDayKey,
} from '@/domain/community/schedule-calendar';

describe('schedule-calendar', () => {
  it('builds a 42-cell grid starting on the Sunday on/before the 1st', () => {
    const grid = buildMonthGrid(2026, 11); // Desember 2026, 1 Des = Selasa
    expect(grid).toHaveLength(42);
    expect(grid[0]?.key).toBe('2026-11-29');
    expect(grid[0]?.inMonth).toBe(false);
    expect(grid[2]).toMatchObject({ key: '2026-12-01', day: 1, inMonth: true });
  });

  it('groups items by local day and sorts by time', () => {
    const items = [
      { id: 'b', at: new Date(2026, 11, 14, 10).toISOString() },
      { id: 'a', at: new Date(2026, 11, 14, 9).toISOString() },
      { id: 'c', at: new Date(2026, 11, 15, 9).toISOString() },
    ];
    const grouped = groupByDay(items, (item) => item.at);
    expect(grouped.get('2026-12-14')?.map((i) => i.id)).toEqual(['a', 'b']);
    expect(grouped.get('2026-12-15')).toHaveLength(1);
  });

  it('expands back-to-back slots only on chosen weekdays', () => {
    const starts = expandSlotStarts({
      fromDay: '2026-12-14', // Senin
      toDay: '2026-12-20',
      weekdays: [1, 3],
      startTime: '09:00',
      endTime: '10:30',
      durationMinutes: 30,
    });
    expect(starts.map((d) => `${toDayKey(d)} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`)).toEqual([
      '2026-12-14 9:00', '2026-12-14 9:30', '2026-12-14 10:00',
      '2026-12-16 9:00', '2026-12-16 9:30', '2026-12-16 10:00',
    ]);
  });

  it('does not emit a slot that would run past the end time', () => {
    const starts = expandSlotStarts({
      fromDay: '2026-12-14', toDay: '2026-12-14', weekdays: [1],
      startTime: '09:00', endTime: '09:50', durationMinutes: 30,
    });
    expect(starts).toHaveLength(1);
  });

  it('caps the batch at the server limit', () => {
    const starts = expandSlotStarts({
      fromDay: '2026-12-01', toDay: '2027-01-31', weekdays: [0, 1, 2, 3, 4, 5, 6],
      startTime: '08:00', endTime: '18:00', durationMinutes: 15,
    });
    expect(starts).toHaveLength(MAX_SLOTS_PER_REQUEST);
  });

  it('labels slot kinds, defaulting legacy slots to video', () => {
    expect(slotKindLabel('in_person')).toBe('Tatap muka');
    expect(slotKindLabel(undefined)).toBe('Video call');
  });
});

describe('buildSlotMarks', () => {
  it('marks days and lets pending requests outrank other tones', async () => {
    const { buildSlotMarks } = await import('@/domain/community/schedule-calendar');
    const at = (h: number) => new Date(2026, 11, 14, h).toISOString();
    const marks = buildSlotMarks([
      { id: '1', starts_at: at(9), ends_at: at(10) },
      { id: '2', starts_at: at(10), ends_at: at(11), booking_status: 'requested' },
      { id: '3', starts_at: new Date(2026, 11, 15, 9).toISOString(), ends_at: at(11), booking_status: 'confirmed' },
    ]);
    expect(marks['2026-12-14']).toEqual({ count: 2, tone: 'pending' });
    expect(marks['2026-12-15']).toEqual({ count: 1, tone: 'confirmed' });
  });
});

describe('formatDayHeading', () => {
  it('writes the weekday and full date in Indonesian', async () => {
    const { formatDayHeading } = await import('@/domain/community/schedule-calendar');
    expect(formatDayHeading('2026-12-14')).toBe('Senin, 14 Desember 2026');
  });
});
