// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

function Harness({ addSlots, closeSlot = vi.fn(), updateSlot = vi.fn(async () => true) }: {
  addSlots: () => void;
  closeSlot?: (id: string) => void;
  updateSlot?: (id: string, payload: unknown) => Promise<boolean>;
}) {
  const slotForm = useSlotForm();
  const dash = { slotForm, addSlots, busy: false, slots: [WED_SLOT], closeSlot, updateSlot, appointments: [], slotFeedback: null, clearSlotFeedback: () => {} };
  return <DoctorSchedulePanel dash={dash as unknown as DoctorDashboardState} />;
}

const dayButton = (key: string) => screen.getByRole('button', { name: new RegExp(`^${key}`) });
const dialog = () => screen.getByRole('dialog', { name: /Jadwal Rabu, 16 Desember 2026/ });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 14, 10), toFake: ['Date'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('tidak menampilkan popup sebelum tanggal dipilih', () => {
  render(<Harness addSlots={vi.fn()} />);

  expect(screen.queryByRole('dialog')).toBeNull();
});

it('membuka popup untuk tanggal yang diklik dan mendaftar slot hari itu', () => {
  render(<Harness addSlots={vi.fn()} />);

  fireEvent.click(dayButton('2026-12-16'));

  expect(dialog()).toBeTruthy();
  expect(screen.getAllByText(/09:00–09:20/).length).toBeGreaterThan(0);
  expect(screen.getByText('Akan dibuat 1 sesi @ 20 menit.')).toBeTruthy();
});

it('memperbarui jumlah slot dari jam dan pengulangan mingguan', () => {
  render(<Harness addSlots={vi.fn()} />);
  fireEvent.click(dayButton('2026-12-16'));

  fireEvent.change(screen.getByLabelText('Praktik selesai'), { target: { value: '10:00' } });
  expect(screen.getByText('Akan dibuat 3 sesi @ 20 menit.')).toBeTruthy();

  fireEvent.click(screen.getByLabelText('Ulangi tiap minggu di hari yang dipilih'));
  fireEvent.change(screen.getByLabelText('Sampai tanggal'), { target: { value: '2026-12-30' } });
  expect(screen.getByText('Akan dibuat 9 sesi @ 20 menit di 3 hari.')).toBeTruthy();
});

it('mengirim form lewat addSlots', () => {
  const addSlots = vi.fn((event?: unknown) => (event as Event | undefined)?.preventDefault?.());
  render(<Harness addSlots={addSlots} />);
  fireEvent.click(dayButton('2026-12-16'));

  fireEvent.click(screen.getByRole('button', { name: 'Simpan jadwal' }));

  expect(addSlots).toHaveBeenCalledTimes(1);
});

it('menutup slot kosong dari popup', () => {
  const closeSlot = vi.fn();
  render(<Harness addSlots={vi.fn()} closeSlot={closeSlot} />);
  fireEvent.click(dayButton('2026-12-16'));

  fireEvent.click(screen.getByRole('button', { name: 'Tutup slot' }));

  expect(closeSlot).toHaveBeenCalledWith('wed');
});

it('menutup popup dengan tombol tutup dan tombol Escape', () => {
  render(<Harness addSlots={vi.fn()} />);
  fireEvent.click(dayButton('2026-12-16'));

  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();

  fireEvent.click(dayButton('2026-12-16'));
  fireEvent.click(screen.getByRole('button', { name: 'Tutup popup jadwal' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('mengubah jadwal terbuka lewat form Ubah dan menutup form setelah berhasil', async () => {
  const updateSlot = vi.fn(async () => true);
  render(<Harness addSlots={vi.fn()} updateSlot={updateSlot} />);
  fireEvent.click(dayButton('2026-12-16'));

  fireEvent.click(screen.getByRole('button', { name: 'Ubah' }));
  expect((screen.getByLabelText('Jam mulai', { selector: 'form[aria-label="Ubah jadwal"] input' }) as HTMLInputElement).value).toBe('09:00');
  fireEvent.change(screen.getByLabelText('Jam mulai', { selector: 'form[aria-label="Ubah jadwal"] input' }), { target: { value: '10:30' } });
  fireEvent.click(screen.getByRole('button', { name: 'Simpan perubahan' }));

  await waitFor(() => expect(updateSlot).toHaveBeenCalledTimes(1));
  expect(updateSlot).toHaveBeenCalledWith('wed', {
    starts_at: new Date(2026, 11, 16, 10, 30).toISOString(),
    duration_minutes: 20,
    kind: 'video',
    location: '',
  });
  await waitFor(() => expect(screen.queryByRole('form', { name: 'Ubah jadwal' })).toBeNull());
});

it('membatalkan ubah jadwal tanpa memanggil updateSlot', () => {
  const updateSlot = vi.fn(async () => true);
  render(<Harness addSlots={vi.fn()} updateSlot={updateSlot} />);
  fireEvent.click(dayButton('2026-12-16'));

  fireEvent.click(screen.getByRole('button', { name: 'Ubah' }));
  fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

  expect(screen.queryByRole('form', { name: 'Ubah jadwal' })).toBeNull();
  expect(updateSlot).not.toHaveBeenCalled();
});

it('menyisakan form Ubah terbuka saat penyimpanan gagal', async () => {
  const updateSlot = vi.fn(async () => false);
  render(<Harness addSlots={vi.fn()} updateSlot={updateSlot} />);
  fireEvent.click(dayButton('2026-12-16'));

  fireEvent.click(screen.getByRole('button', { name: 'Ubah' }));
  fireEvent.click(screen.getByRole('button', { name: 'Simpan perubahan' }));

  await waitFor(() => expect(updateSlot).toHaveBeenCalled());
  expect(screen.getByRole('form', { name: 'Ubah jadwal' })).toBeTruthy();
});
