// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DoctorSlot } from '@/domain/entities/community';
import { DoctorAvailability } from '@/presentation/community/doctor-availability';

const request = vi.hoisted(() => vi.fn());

vi.mock('@/composition/community', () => ({
  communityRequest: request,
  communityJson: (method: string, body: unknown) => ({ method, body }),
}));

const DOCTOR = { user_id: 'doc-1', display_name: 'dr. Fajar Nugroho' };

function slot(id: string, day: number, hour: number, minutes = 20): DoctorSlot {
  const start = new Date(2026, 11, day, hour);
  return {
    id,
    starts_at: start.toISOString(),
    ends_at: new Date(start.getTime() + minutes * 60_000).toISOString(),
    kind: 'video',
  };
}

const SLOTS = [slot('today-14', 14, 14), slot('wed-09', 16, 9)];

function serveSlots(rows: DoctorSlot[]) {
  request.mockImplementation(async (path: string) => (path.endsWith('/slots') ? rows : {}));
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 14, 10), toFake: ['Date'] });
  request.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('DoctorAvailability', () => {
  it('shows an empty state without a calendar when the doctor has no slots', async () => {
    serveSlots([]);
    render(<DoctorAvailability doctor={DOCTOR} />);

    expect(await screen.findByText('Belum ada jadwal tersedia.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Hari ini' })).toBeNull();
  });

  it('offers the nearest slots as chips and preselects the nearest day', async () => {
    serveSlots(SLOTS);
    render(<DoctorAvailability doctor={DOCTOR} />);

    expect(await screen.findByRole('button', { name: 'Hari ini 14:00' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Rab, 16 Des 09:00' })).toBeTruthy();
    expect(screen.getByText('Siang')).toBeTruthy();
    expect(screen.getByRole('button', { name: /14:00–14:20/ })).toBeTruthy();
  });

  it('shows a confirmation summary after choosing a slot', async () => {
    serveSlots(SLOTS);
    render(<DoctorAvailability doctor={DOCTOR} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Rab, 16 Des 09:00' }));

    expect(screen.getByText('Ringkasan permintaan')).toBeTruthy();
    expect(screen.getByText('20 menit')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kirim permintaan' })).toBeTruthy();
  });

  it('books the slot with the note and links to the consultation list', async () => {
    serveSlots(SLOTS);
    const onBooked = vi.fn();
    render(<DoctorAvailability doctor={DOCTOR} onBooked={onBooked} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Hari ini 14:00' }));
    fireEvent.change(screen.getByLabelText(/Keluhan/), { target: { value: ' Demam 2 hari ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim permintaan' }));

    expect(await screen.findByText(/Permintaan terkirim/)).toBeTruthy();
    expect(request).toHaveBeenCalledWith('/appointments', {
      method: 'POST',
      body: { slot_id: 'today-14', note: 'Demam 2 hari' },
    });
    expect(screen.getByRole('link', { name: 'Lihat Konsultasi Saya' }).getAttribute('href')).toBe('/app/konsultasi');
    expect(onBooked).toHaveBeenCalledTimes(1);
  });

  it('shows the server error and reloads slots when the slot was taken meanwhile', async () => {
    request.mockImplementation(async (path: string) => {
      if (path.endsWith('/slots')) return SLOTS;
      throw new Error('Jadwal tidak tersedia');
    });
    render(<DoctorAvailability doctor={DOCTOR} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Hari ini 14:00' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kirim permintaan' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Jadwal tidak tersedia');
    await waitFor(() => {
      const slotLoads = request.mock.calls.filter(([path]) => String(path).endsWith('/slots'));
      expect(slotLoads).toHaveLength(2);
    });
    expect(screen.queryByText('Ringkasan permintaan')).toBeNull();
  });
});
