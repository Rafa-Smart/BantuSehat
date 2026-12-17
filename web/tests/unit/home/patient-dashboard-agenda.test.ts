import { describe, expect, it } from 'vitest';
import { buildDayAgenda } from '@/presentation/home/patient-dashboard-agenda';
import type { PatientAdherenceLog, PatientReminder } from '@/domain/entities/reminder';

const DAY = new Date(2026, 11, 14, 9, 0);
const ISO = '2026-12-14';

const reminder: PatientReminder = {
  id: 'r1',
  title: 'Paracetamol',
  type: 'medication',
  times: ['08:00', '20:00'],
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  enabled: true,
  createdAtIso: '2026-12-01T00:00:00Z',
  updatedAtIso: '2026-12-01T00:00:00Z',
  source: 'manual',
} as PatientReminder;

const log = (over: Partial<PatientAdherenceLog>): PatientAdherenceLog =>
  ({ id: 'l', reminderId: 'r1', reminderTitle: 'Paracetamol', actionDateIso: ISO, actionTime: '08:05', scheduledTime: '08:00', status: 'taken', ...over }) as PatientAdherenceLog;

describe('buildDayAgenda', () => {
  it('menandai hanya slot yang benar-benar dicatat sebagai done', () => {
    const items = buildDayAgenda(DAY, [reminder], [], [log({})]);
    expect(items.map((i) => [i.time, i.done])).toEqual([['08:00', true], ['20:00', false]]);
  });

  it('mengabaikan log hari lain, jam lain, atau status selain taken', () => {
    const logs = [
      log({ actionDateIso: '2026-12-13' }),
      log({ scheduledTime: '20:00', status: 'missed' as PatientAdherenceLog['status'] }),
    ];
    const items = buildDayAgenda(DAY, [reminder], [], logs);
    expect(items.every((i) => !i.done)).toBe(true);
  });

  it('tidak memuat pengingat yang dihapus atau di luar rentang tanggal', () => {
    const deleted = { ...reminder, id: 'r2', deletedAtIso: '2026-12-10T00:00:00Z' };
    const expired = { ...reminder, id: 'r3', endDate: '2026-12-10' };
    expect(buildDayAgenda(DAY, [deleted, expired], [], [])).toEqual([]);
  });
});
