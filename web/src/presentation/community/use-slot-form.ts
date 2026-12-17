'use client';

import { useMemo, useState } from 'react';
import { expandSlotStarts, weekdayOfDay } from '@/domain/community/schedule-calendar';
import type { SlotKind } from '@/domain/entities/community';

/** Keadaan form "Tambah jadwal" untuk satu hari terpilih, dengan opsi ulang mingguan. */
export function useSlotForm() {
  const [kind, setKind] = useState<SlotKind>('video');
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [location, setLocation] = useState('');
  const [fromDay, setFromDay] = useState('');
  const [repeat, setRepeat] = useState(false);
  const [repeatUntil, setRepeatUntil] = useState('');
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('12:00');

  const starts = useMemo(() => {
    if (!fromDay) return [];
    return expandSlotStarts({
      fromDay,
      toDay: repeat && repeatUntil ? repeatUntil : fromDay,
      weekdays,
      startTime,
      endTime,
      durationMinutes,
    });
  }, [fromDay, repeat, repeatUntil, weekdays, startTime, endTime, durationMinutes]);

  /** Memilih hari baru mengatur ulang pengulangan ke hari-dalam-minggu yang sama. */
  const setDay = (day: string) => {
    setFromDay(day);
    setRepeat(false);
    setRepeatUntil('');
    setWeekdays([weekdayOfDay(day)]);
  };

  const toggleRepeat = (on: boolean) => {
    setRepeat(on);
    if (!on) setRepeatUntil('');
  };

  const toggleWeekday = (day: number) =>
    setWeekdays((current) =>
      current.includes(day) ? current.filter((d) => d !== day) : [...current, day],
    );

  return {
    kind, setKind, durationMinutes, setDurationMinutes, location, setLocation,
    fromDay, setDay, repeat, toggleRepeat, repeatUntil, setRepeatUntil, weekdays, toggleWeekday,
    startTime, setStartTime, endTime, setEndTime, starts,
    payload: { kind, duration_minutes: durationMinutes, location: location.trim() },
  };
}

export type SlotFormState = ReturnType<typeof useSlotForm>;
