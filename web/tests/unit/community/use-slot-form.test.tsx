// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { weekdayOfDay } from '@/domain/community/schedule-calendar';
import { useSlotForm } from '@/presentation/community/use-slot-form';

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 10, 8, 0));
});
afterAll(() => vi.useRealTimers());

const dayOf = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

it('computes the weekday of a day key (0 = Minggu)', () => {
  expect(weekdayOfDay('2026-12-14')).toBe(1);
  expect(weekdayOfDay('2026-12-20')).toBe(0);
});

it('creates back-to-back slots on the chosen day only', () => {
  const { result } = renderHook(() => useSlotForm());
  act(() => {
    result.current.setDay('2026-12-16');
    result.current.setStartTime('09:00');
    result.current.setEndTime('10:00');
    result.current.setDurationMinutes(20);
  });

  expect(result.current.starts).toHaveLength(3);
  expect(new Set(result.current.starts.map(dayOf))).toEqual(new Set(['2026-12-16']));
});

it('repeats weekly on the same weekday until the chosen date', () => {
  const { result } = renderHook(() => useSlotForm());
  act(() => {
    result.current.setDay('2026-12-16'); // Rabu
    result.current.setStartTime('09:00');
    result.current.setEndTime('10:00');
    result.current.setDurationMinutes(20);
    result.current.toggleRepeat(true);
    result.current.setRepeatUntil('2026-12-30');
  });

  expect(result.current.starts).toHaveLength(9);
  expect(new Set(result.current.starts.map(dayOf))).toEqual(new Set(['2026-12-16', '2026-12-23', '2026-12-30']));
});

it('clears the repeat date when another day is picked', () => {
  const { result } = renderHook(() => useSlotForm());
  act(() => {
    result.current.setDay('2026-12-16');
    result.current.toggleRepeat(true);
    result.current.setRepeatUntil('2026-12-30');
  });
  act(() => result.current.setDay('2026-12-17'));

  expect(result.current.repeat).toBe(false);
  expect(result.current.repeatUntil).toBe('');
  expect(result.current.weekdays).toEqual([4]);
});

it('melewati jam yang sudah lewat atau kurang dari 5 menit lagi pada hari ini', () => {
  vi.setSystemTime(new Date(2026, 11, 10, 9, 41));
  const { result } = renderHook(() => useSlotForm());
  act(() => {
    result.current.setDay('2026-12-10');
    result.current.setStartTime('09:00');
    result.current.setEndTime('10:20');
    result.current.setDurationMinutes(20);
  });

  // 09:00, 09:20, 09:40 sudah lewat atau < 5 menit; hanya 10:00 yang tersisa.
  expect(result.current.skipped).toBe(3);
  expect(result.current.starts).toHaveLength(1);
  vi.setSystemTime(new Date(2026, 11, 10, 8, 0));
});
