// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CalendarMark } from '@/domain/community/schedule-calendar';
import { ScheduleCalendar } from '@/presentation/community/schedule-calendar';

const MARKS: Record<string, CalendarMark> = {
  '2026-12-14': { count: 1, tone: 'open' },
  '2026-12-16': { count: 2, tone: 'open' },
};

const dayButton = (key: string) => screen.getByRole('button', { name: new RegExp(`^${key}`) });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 14, 10), toFake: ['Date'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('ScheduleCalendar', () => {
  it('lets patients select only days with open slots and shows the slot count', () => {
    const onSelectDay = vi.fn();
    render(<ScheduleCalendar mode="patient" marks={MARKS} selectedDay={null} onSelectDay={onSelectDay} />);

    expect(screen.getByText('2 slot')).toBeTruthy();
    expect(dayButton('2026-12-15').hasAttribute('disabled')).toBe(true);
    expect(dayButton('2026-12-16').hasAttribute('disabled')).toBe(false);

    fireEvent.click(dayButton('2026-12-15'));
    expect(onSelectDay).not.toHaveBeenCalled();
    fireEvent.click(dayButton('2026-12-16'));
    expect(onSelectDay).toHaveBeenCalledWith('2026-12-16');
  });

  it('lets doctors select today and future days without slots, but not past days', () => {
    render(<ScheduleCalendar mode="doctor" marks={{}} selectedDay={null} onSelectDay={vi.fn()} />);

    expect(dayButton('2026-12-20').hasAttribute('disabled')).toBe(false);
    expect(dayButton('2026-12-14').hasAttribute('disabled')).toBe(false);
    expect(dayButton('2026-12-13').hasAttribute('disabled')).toBe(true);
  });

  it('jumps back to the current month and selects today with the "Hari ini" button', () => {
    const onSelectDay = vi.fn();
    render(<ScheduleCalendar mode="doctor" marks={{}} selectedDay={null} onSelectDay={onSelectDay} />);

    fireEvent.click(screen.getByRole('button', { name: 'Bulan berikutnya' }));
    expect(screen.getByText(/januari 2027/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Hari ini' }));
    expect(screen.getByText(/desember 2026/i)).toBeTruthy();
    expect(onSelectDay).toHaveBeenCalledWith('2026-12-14');
  });

  it('does not allow navigating before the current month', () => {
    render(<ScheduleCalendar mode="patient" marks={MARKS} selectedDay={null} onSelectDay={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Bulan sebelumnya' }).hasAttribute('disabled')).toBe(true);
  });

  it('marks the selected day as pressed', () => {
    render(<ScheduleCalendar mode="patient" marks={MARKS} selectedDay="2026-12-16" onSelectDay={vi.fn()} />);

    expect(dayButton('2026-12-16').getAttribute('aria-pressed')).toBe('true');
    expect(dayButton('2026-12-14').getAttribute('aria-pressed')).toBe('false');
  });
});
