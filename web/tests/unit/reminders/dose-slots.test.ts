import { describe, expect, it } from 'vitest';
import { todayDoseSlots, type PatientReminder } from '@/domain/entities/reminder';

const reminder: PatientReminder = {
  id: 'r1', title: 'Paracetamol', type: 'medication', times: ['03:07', '12:00', '20:00'],
  startDate: '2026-12-01', endDate: '2026-12-31', enabled: true,
  createdAtIso: '2026-12-01T00:00:00Z', updatedAtIso: '2026-12-01T00:00:00Z',
};

// 14 Des 2026 09:27 waktu lokal
const NOW = new Date(2026, 11, 14, 9, 27);

describe('todayDoseSlots', () => {
  it('menghitung keterlambatan sebenarnya, bukan angka tetap', () => {
    const early = todayDoseSlots([reminder], [], NOW)[0];
    expect(early?.status).toBe('overdue');
    expect(early?.lateMinutes).toBe(6 * 60 + 20);
  });

  it('jadwal yang belum tiba berstatus upcoming dengan keterlambatan 0', () => {
    const slots = todayDoseSlots([reminder], [], NOW);
    expect(slots.map((s) => [s.time, s.status, s.lateMinutes])).toEqual([
      ['03:07', 'overdue', 380],
      ['12:00', 'upcoming', 0],
      ['20:00', 'upcoming', 0],
    ]);
  });

  it('dalam 2 jam pertama berstatus due', () => {
    const slot = todayDoseSlots([{ ...reminder, times: ['08:00'] }], [], NOW)[0];
    expect(slot?.status).toBe('due');
    expect(slot?.lateMinutes).toBe(87);
  });

  it('pengingat yang sudah berakhir atau nonaktif tidak muncul', () => {
    expect(todayDoseSlots([{ ...reminder, endDate: '2026-12-13' }], [], NOW)).toEqual([]);
    expect(todayDoseSlots([{ ...reminder, enabled: false }], [], NOW)).toEqual([]);
  });
});
