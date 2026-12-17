'use client';

import { useState } from 'react';
import {
  buildMonthGrid,
  CALENDAR_TONE_LABELS,
  formatDayHeading,
  isDayDisabled,
  toDayKey,
  WEEKDAY_LABELS,
  type CalendarMark,
  type CalendarMode,
  type CalendarTone,
} from '@/domain/community/schedule-calendar';

const TONE_DOT_CLASS: Record<CalendarTone, string> = {
  open: 'bg-sky-500',
  pending: 'bg-amber-500',
  confirmed: 'bg-teal-600',
};

const TONE_BADGE_CLASS: Record<CalendarTone, string> = {
  open: 'bg-sky-100 text-sky-800',
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-teal-100 text-teal-800',
};

const NAV_BUTTON = 'rounded-full px-3 py-1 font-bold text-navy-900 hover:bg-sky-50 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent';

interface ScheduleCalendarProps {
  marks: Record<string, CalendarMark>;
  selectedDay: string | null;
  onSelectDay: (dayKey: string) => void;
  /** Pasien hanya bisa memilih hari berjadwal; dokter bisa memilih hari ini dan seterusnya. */
  mode: CalendarMode;
  /** Hari yang bulannya ditampilkan pertama kali; bawaan: bulan berjalan. */
  initialDay?: string | null;
}

function cellClass(selected: boolean, disabled: boolean, inMonth: boolean, isToday: boolean): string {
  const base = 'flex min-h-16 flex-col items-start justify-between rounded-xl border p-1.5 text-left text-sm font-semibold transition-colors sm:min-h-20 sm:p-2';
  if (selected) return `${base} border-navy-900 bg-navy-900 text-white`;
  if (disabled) return `${base} cursor-not-allowed border-transparent bg-slate-50/60 text-slate-300`;
  const tone = inMonth ? 'text-navy-900' : 'text-slate-400';
  return `${base} border-sky-100 bg-white hover:bg-sky-50 ${tone} ${isToday ? 'ring-2 ring-sky-400' : ''}`;
}

export function ScheduleCalendar({ marks, selectedDay, onSelectDay, mode, initialDay }: ScheduleCalendarProps) {
  const [today] = useState(() => new Date());
  const todayKey = toDayKey(today);
  const [cursor, setCursor] = useState(() => {
    const [year = today.getFullYear(), month = today.getMonth() + 1] = (initialDay ?? todayKey).split('-').map(Number);
    return { year, month: month - 1 };
  });
  const title = new Date(cursor.year, cursor.month, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
  const canGoBack = cursor.year * 12 + cursor.month > today.getFullYear() * 12 + today.getMonth();
  const shift = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  };
  const goToToday = () => {
    setCursor({ year: today.getFullYear(), month: today.getMonth() });
    if (!isDayDisabled(todayKey, todayKey, marks, mode)) onSelectDay(todayKey);
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <button type="button" onClick={() => shift(-1)} disabled={!canGoBack} aria-label="Bulan sebelumnya" className={NAV_BUTTON}>‹</button>
        <strong className="text-sm capitalize text-navy-900">{title}</strong>
        <div className="flex items-center gap-1">
          <button type="button" onClick={goToToday} className="rounded-full border border-sky-200 px-3 py-1 text-xs font-bold text-sky-800 hover:bg-sky-50">Hari ini</button>
          <button type="button" onClick={() => shift(1)} aria-label="Bulan berikutnya" className={NAV_BUTTON}>›</button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-text-muted">
        {WEEKDAY_LABELS.map((label) => <span key={label}>{label}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {buildMonthGrid(cursor.year, cursor.month).map((cell) => {
          const mark = marks[cell.key];
          const selected = selectedDay === cell.key;
          const disabled = isDayDisabled(cell.key, todayKey, marks, mode);
          return (
            <button
              key={cell.key}
              type="button"
              disabled={disabled}
              onClick={() => onSelectDay(cell.key)}
              aria-pressed={selected}
              aria-label={`${cell.key}${mark ? `, ${mark.count} jadwal` : ''}`}
              className={cellClass(selected, disabled, cell.inMonth, cell.key === todayKey)}
            >
              <span>{cell.day}</span>
              {mark && (
                <span className={`rounded-md px-1 text-[10px] font-bold leading-4 sm:text-[11px] ${selected ? 'bg-white/20 text-white' : TONE_BADGE_CLASS[mark.tone]}`}>
                  {mark.count} slot
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Keterangan warna titik pada kalender; hanya nada yang dipakai yang ditampilkan. */
export function CalendarLegend({ tones }: { tones: CalendarTone[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-text-muted" aria-label="Keterangan warna">
      {tones.map((tone) => (
        <li key={tone} className="flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${TONE_DOT_CLASS[tone]}`} />
          {CALENDAR_TONE_LABELS[tone]}
        </li>
      ))}
    </ul>
  );
}

export function DayHeading({ dayKey, count }: { dayKey: string; count: number }) {
  return (
    <h3 className="mt-4 flex items-baseline justify-between gap-2 border-t border-sky-100 pt-4 text-sm font-bold text-navy-900">
      {formatDayHeading(dayKey)}
      <span className="text-xs font-semibold text-text-muted">{count} jadwal</span>
    </h3>
  );
}
