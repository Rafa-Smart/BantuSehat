// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const requestMock = vi.fn();
let failWith: string | null = null;

function request(...args: unknown[]) {
  if (failWith !== null) return Promise.reject(new Error(failWith));
  return requestMock(...args);
}

vi.mock('@/composition/community', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/composition/community')>();
  return { ...actual, communityRequest: (...args: unknown[]) => request(...args) };
});

const { useDoctorAppointmentActions, useDoctorSlotActions } = await import(
  '@/presentation/community/use-doctor-actions'
);

function context() {
  return {
    load: vi.fn(async () => {}),
    setMessage: vi.fn(),
    busy: false,
    setBusy: vi.fn(),
  };
}

describe('aksi slot dokter', () => {
  beforeEach(() => {
    requestMock.mockReset();
    failWith = null;
  });

  it('menutup slot lalu memuat ulang daftar', async () => {
    requestMock.mockResolvedValue({ closed: true });
    const ctx = context();
    const { result } = renderHook(() => useDoctorSlotActions(ctx));

    await act(() => result.current.closeSlot('slot-1'));

    expect(requestMock).toHaveBeenCalledWith('/doctor/slots/slot-1', { method: 'DELETE' });
    expect(ctx.load).toHaveBeenCalledTimes(1);
    expect(ctx.setMessage).toHaveBeenLastCalledWith('Jadwal ditutup.');
  });

  it('menampilkan pesan galat server saat slot gagal ditutup', async () => {
    failWith = 'Jadwal sudah dipesan. Proses janji terlebih dahulu.';
    const ctx = context();
    const { result } = renderHook(() => useDoctorSlotActions(ctx));

    await act(() => result.current.closeSlot('slot-1'));

    expect(ctx.setMessage).toHaveBeenLastCalledWith('Jadwal sudah dipesan. Proses janji terlebih dahulu.');
    expect(ctx.load).not.toHaveBeenCalled();
  });

  it('mengubah jadwal dan mengembalikan true saat berhasil', async () => {
    requestMock.mockResolvedValue({ id: 'slot-1' });
    const ctx = context();
    const { result } = renderHook(() => useDoctorSlotActions(ctx));
    const payload = {
      starts_at: '2026-12-16T02:30:00.000Z',
      duration_minutes: 20,
      kind: 'video' as const,
      location: '',
    };

    let ok = false;
    await act(async () => {
      ok = await result.current.updateSlot('slot-1', payload);
    });

    expect(ok).toBe(true);
    expect(requestMock.mock.calls[0]?.[0]).toBe('/doctor/slots/slot-1');
    expect(ctx.load).toHaveBeenCalledTimes(1);
    expect(ctx.setMessage).toHaveBeenLastCalledWith('Jadwal diperbarui.');
  });

  it('mengubah jadwal yang bentrok mengembalikan false dan tidak memuat ulang', async () => {
    failWith = 'Jadwal bentrok dengan jadwal Anda yang sudah ada.';
    const ctx = context();
    const { result } = renderHook(() => useDoctorSlotActions(ctx));

    let ok = true;
    await act(async () => {
      ok = await result.current.updateSlot('slot-1', {
        starts_at: '2026-12-16T02:30:00.000Z',
        duration_minutes: 20,
        kind: 'video',
        location: '',
      });
    });

    expect(ok).toBe(false);
    expect(ctx.setMessage).toHaveBeenLastCalledWith('Jadwal bentrok dengan jadwal Anda yang sudah ada.');
    expect(ctx.load).not.toHaveBeenCalled();
  });
});

describe('aksi janji dokter', () => {
  beforeEach(() => {
    requestMock.mockReset();
    failWith = null;
  });

  it('menerima permintaan lalu memuat ulang daftar', async () => {
    requestMock.mockResolvedValue({});
    const ctx = context();
    const { result } = renderHook(() => useDoctorAppointmentActions(ctx, {}));

    await act(() => result.current.act('appt-1', 'confirm'));

    expect(requestMock).toHaveBeenCalledWith('/appointments/appt-1/action', expect.objectContaining({ method: 'POST' }));
    expect(ctx.load).toHaveBeenCalledTimes(1);
  });

  it('menolak permintaan yang gagal diproses dan menampilkan pesan galat', async () => {
    failWith = 'Janji ini sudah tidak dapat diubah.';
    const ctx = context();
    const { result } = renderHook(() => useDoctorAppointmentActions(ctx, {}));

    await act(() => result.current.act('appt-1', 'decline'));

    expect(ctx.setMessage).toHaveBeenLastCalledWith('Janji ini sudah tidak dapat diubah.');
    expect(ctx.load).not.toHaveBeenCalled();
  });
});
