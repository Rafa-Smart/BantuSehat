// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { DoctorSlot } from '@/domain/entities/community';
import { DoctorSchedulePanel } from '@/presentation/community/doctor-schedule-panel';
import type { DoctorDashboardState } from '@/presentation/community/use-doctor-dashboard';
import { useSlotForm } from '@/presentation/community/use-slot-form';

const WED_SLOT: DoctorSlot = {
  id: 'wed',
  starts_at: new Date(2026, 11, 16, 9).toISOString(),
  ends_at: new Date(2026, 11, 16, 9, 20).toISOString(),
  kind: 'video',
  booking_status: null,
};

function Harness({ addSlots }: { addSlots: () => void }) {
  const slotForm = useSlotForm();
  const dash = { slotForm, addSlots, busy: false, slots: [WED_SLOT], closeSlot: vi.fn(), appointments: [] };
  return <DoctorSchedulePanel dash={dash as unknown as DoctorDashboardState} />;
}

const dayButton = (key: string) => screen.getByRole('button', { name: new RegExp(`^${key}`) });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 14, 10), toFake: ['Date'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('asks the doctor to pick a date before showing the form', () => {
  render(<Harness addSlots={vi.fn()} />);

  expect(screen.getByText('Pilih tanggal di kalender untuk menambah jadwal.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Simpan jadwal' })).toBeNull();
});

it('opens the add form for the clicked day and lists that day\'s slots', () => {
  render(<Harness addSlots={vi.fn()} />);

  fireEvent.click(dayButton('2026-12-16'));

  expect(screen.getByRole('heading', { name: /Tambah jadwal — Rabu, 16 Desember 2026/ })).toBeTruthy();
  expect(screen.getByText(/09:00–09:20/)).toBeTruthy();
  expect(screen.getByText('9 jadwal akan dibuat.')).toBeTruthy();
});

it('updates the slot count from the time window and weekly repeat', () => {
  render(<Harness addSlots={vi.fn()} />);
  fireEvent.click(dayButton('2026-12-16'));

  fireEvent.change(screen.getByLabelText('Jam selesai'), { target: { value: '10:00' } });
  expect(screen.getByText('3 jadwal akan dibuat.')).toBeTruthy();

  fireEvent.click(screen.getByLabelText('Ulangi mingguan'));
  fireEvent.change(screen.getByLabelText('Sampai tanggal'), { target: { value: '2026-12-30' } });
  expect(screen.getByText('9 jadwal akan dibuat.')).toBeTruthy();
});

it('submits through addSlots', () => {
  const addSlots = vi.fn((event?: unknown) => (event as Event | undefined)?.preventDefault?.());
  render(<Harness addSlots={addSlots} />);
  fireEvent.click(dayButton('2026-12-16'));

  fireEvent.click(screen.getByRole('button', { name: 'Simpan jadwal' }));

  expect(addSlots).toHaveBeenCalledTimes(1);
});
