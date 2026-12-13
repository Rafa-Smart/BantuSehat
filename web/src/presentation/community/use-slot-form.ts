'use client';

import { useMemo, useState } from 'react';
import { expandSlotStarts } from '@/domain/community/schedule-calendar';
import type { SlotKind } from '@/domain/entities/community';

const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

/** Keadaan form "Tambah jadwal": satu hari, atau berulang pada hari-hari terpilih. */
export function useSlotForm() {
  const [kind, setKind] = useState<SlotKind>('video');
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [location, setLocation] = useState('');
  const [fromDay, setFromDay] = useState('');
  const [toDay, setToDay] = useState('');
  const [weekdays, setWeekdays] = useState<number[]>(ALL_WEEKDAYS);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('12:00');

  const starts = useMemo(() => {
    if (!fromDay) return [];
    return expandSlotStarts({
      fromDay,
      toDay: toDay || fromDay,
      weekdays,
      startTime,
      endTime,
      durationMinutes,
    });
  }, [fromDay, toDay, weekdays, startTime, endTime, durationMinutes]);

  const toggleWeekday = (day: number) =>
    setWeekdays((current) =>
      current.includes(day) ? current.filter((d) => d !== day) : [...current, day],
    );

  return {
    kind, setKind, durationMinutes, setDurationMinutes, location, setLocation,
    fromDay, setFromDay, toDay, setToDay, weekdays, toggleWeekday,
    startTime, setStartTime, endTime, setEndTime, starts,
    payload: { kind, duration_minutes: durationMinutes, location: location.trim() },
  };
}

export type SlotFormState = ReturnType<typeof useSlotForm>;
