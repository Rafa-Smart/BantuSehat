'use client';

import { useState } from 'react';
import {
  buildMonthGrid,
  WEEKDAY_LABELS,
  type CalendarMark,
  type CalendarTone,
} from '@/domain/community/schedule-calendar';

const TONE_CLASS: Record<CalendarTone, string> = {
  open: 'bg-sky-500',
  pending: 'bg-amber-500',
  confirmed: 'bg-teal-600',
};

interface ScheduleCalendarProps {
  marks: Record<string, CalendarMark>;
  selectedDay: string | null;
  onSelectDay: (dayKey: string) => void;
}

export function ScheduleCalendar({ marks, selectedDay, onSelectDay }: ScheduleCalendarProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const title = new Date(cursor.year, cursor.month, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
  const shift = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button type="button" onClick={() => shift(-1)} aria-label="Bulan sebelumnya" className="rounded-full px-3 py-1 font-bold text-navy-900 hover:bg-sky-50">‹</button>
        <strong className="text-sm capitalize text-navy-900">{title}</strong>
        <button type="button" onClick={() => shift(1)} aria-label="Bulan berikutnya" className="rounded-full px-3 py-1 font-bold text-navy-900 hover:bg-sky-50">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-text-muted">
        {WEEKDAY_LABELS.map((label) => <span key={label}>{label}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {buildMonthGrid(cursor.year, cursor.month).map((cell) => {
          const mark = marks[cell.key];
          const selected = selectedDay === cell.key;
          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => onSelectDay(cell.key)}
              aria-pressed={selected}
              aria-label={`${cell.key}${mark ? `, ${mark.count} jadwal` : ''}`}
              className={`flex h-11 flex-col items-center justify-center rounded-xl text-sm font-semibold ${
                selected ? 'bg-navy-900 text-white' : cell.inMonth ? 'text-navy-900 hover:bg-sky-50' : 'text-slate-300'
              }`}
            >
              {cell.day}
              {mark && <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${selected ? 'bg-white' : TONE_CLASS[mark.tone]}`} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
