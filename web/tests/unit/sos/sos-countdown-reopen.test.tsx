// @vitest-environment happy-dom
// Regresi keselamatan: setelah satu SOS terkirim dan modal ditutup, membuka modal lagi
// dulu langsung mengirim SOS kedua tanpa hitung mundur (secondsLeft tertinggal 0).
// Flutter tidak punya bug ini karena controller dibuat baru tiap lembar dibuka.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const triggerSosAlert = vi.fn();
const getSosConfig = vi.fn();
vi.mock('@/composition/sos', () => ({
  triggerSosAlert: (...args: unknown[]) => triggerSosAlert(...args),
  getSosConfig: (...args: unknown[]) => getSosConfig(...args),
}));
vi.mock('@/presentation/sos/read-gps', () => ({ readGps: vi.fn(async () => ({})) }));

import { useSosCountdown } from '@/presentation/sos/use-sos-countdown';

async function tick(times: number) {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
  }
}

describe('useSosCountdown: modal dibuka ulang', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    triggerSosAlert.mockReset().mockResolvedValue({ status: 'sent' });
    getSosConfig.mockReset().mockResolvedValue({
      sos_settings: { include_location: false, countdown_seconds: 7 },
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('memulai hitung mundur dari awal dan tidak mengirim SOS kedua seketika', async () => {
    const { result, rerender } = renderHook(
      ({ open }) => useSosCountdown({ open, triggerSource: 'manual_sos', initialSeconds: 7 }),
      { initialProps: { open: true } },
    );
    await act(async () => {}); // konfigurasi SOS dimuat

    await tick(7);
    expect(triggerSosAlert).toHaveBeenCalledTimes(1);

    rerender({ open: false });
    rerender({ open: true });
    await act(async () => {});

    expect(result.current.secondsLeft).toBe(7);
    expect(triggerSosAlert).toHaveBeenCalledTimes(1);

    await tick(6);
    expect(triggerSosAlert).toHaveBeenCalledTimes(1);

    await tick(1);
    expect(triggerSosAlert).toHaveBeenCalledTimes(2);
  });
});
