// Kontrak paritas kepatuhan minum obat (dosis terjadwal, runtun, predikat).
// Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/adherence.test.ts
// Flutter: mobile/test/parity/adherence_test.dart
import { describe, expect, it } from 'vitest';
import type { PatientAdherenceLog, PatientReminder } from '@/domain/entities/reminder';
import { computeAdherenceAnalytics } from '@/domain/services/adherence-analytics';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';

interface Input {
  now: string; // YYYY-MM-DDTHH:mm (waktu lokal)
  days: number;
  reminders: { id: string; times: string[]; start_date: string; end_date: string | null; active: boolean }[];
  logs: { reminder_id: string; scheduled_time: string; date: string; time: string; action: 'taken' | 'skipped' }[];
}

function localDate(value: string): Date {
  const [d, t = '00:00'] = value.split('T');
  const [y, m, day] = d!.split('-').map(Number);
  const [h, mi] = t.split(':').map(Number);
  return new Date(y!, m! - 1, day!, h!, mi!);
}

function run(i: Input) {
  const reminders: PatientReminder[] = i.reminders.map((r) => ({
    id: r.id, title: r.id, type: 'medication', times: r.times, startDate: r.start_date,
    endDate: r.end_date ?? undefined, enabled: r.active, createdAtIso: '2026-01-01T00:00:00Z',
  }));
  const logs: PatientAdherenceLog[] = i.logs.map((l, n) => ({
    id: `l${n}`, reminderId: l.reminder_id, reminderTitle: l.reminder_id, actionDateIso: l.date,
    actionTime: l.time, scheduledTime: l.scheduled_time, status: l.action === 'taken' ? 'taken' : 'missed',
  }));
  const a = computeAdherenceAnalytics({ reminders, logs, daysRange: i.days, now: localDate(i.now) });
  return {
    total_scheduled: a.totalScheduled, total_taken: a.totalTaken, total_skipped: a.totalSkipped,
    adherence_rate: a.adherenceRate, streak_days: a.streakDays, grade: a.grade, grade_label: a.gradeLabel,
    daily: a.dailyPoints.map((p) => ({ date: p.date, label: p.dayLabel, scheduled: p.totalScheduled, taken: p.totalTaken, skipped: p.totalSkipped })),
  };
}

const AMLO = { id: 'amlo', times: ['07:00'], start_date: '2026-12-15', end_date: null, active: true };
const OMEP = { id: 'omep', times: ['06:30', '18:30'], start_date: '2026-12-18', end_date: '2026-12-21', active: true };
const taken = (id: string, slot: string, date: string, time = slot) => ({ reminder_id: id, scheduled_time: slot, date, time, action: 'taken' as const });

const CASES: { description: string; input: Input }[] = [
  { description: 'tanpa jadwal dan catatan', input: { now: '2026-12-22T08:00', days: 7, reminders: [], logs: [] } },
  {
    description: 'patuh penuh 7 hari, runtun berlanjut',
    input: { now: '2026-12-22T08:00', days: 7, reminders: [AMLO], logs: ['16', '17', '18', '19', '20', '21', '22'].map((d) => taken('amlo', '07:00', `2026-12-${d}`, '07:10')) },
  },
  {
    description: 'dosis hari ini belum jatuh tempo tidak memutus runtun',
    input: { now: '2026-12-22T06:00', days: 7, reminders: [AMLO], logs: ['19', '20', '21'].map((d) => taken('amlo', '07:00', `2026-12-${d}`)) },
  },
  {
    description: 'dosis terlewat tanpa catatan menurunkan persentase',
    input: { now: '2026-12-22T20:00', days: 7, reminders: [AMLO, OMEP], logs: [taken('amlo', '07:00', '2026-12-22'), taken('omep', '06:30', '2026-12-20'), { reminder_id: 'omep', scheduled_time: '18:30', date: '2026-12-20', time: '19:00', action: 'skipped' }] },
  },
  {
    description: 'aksi terakhir per jadwal yang dipakai',
    input: { now: '2026-12-22T20:00', days: 3, reminders: [AMLO], logs: [{ reminder_id: 'amlo', scheduled_time: '07:00', date: '2026-12-22', time: '07:05', action: 'skipped' }, taken('amlo', '07:00', '2026-12-22', '08:30')] },
  },
  {
    description: 'pengingat nonaktif dan jam tidak valid diabaikan',
    input: { now: '2026-12-22T20:00', days: 2, reminders: [{ ...AMLO, active: false }, { id: 'x', times: ['25:00', '12:00'], start_date: '2026-12-01', end_date: null, active: true }], logs: [taken('x', '12:00', '2026-12-22')] },
  },
];

describe('parity: adherence analytics', () => {
  if (RECORD) {
    it('record adherence_analytics', () => recordParityCases('adherence_analytics', CASES, (i) => run(i as Input)));
    return;
  }
  for (const c of loadParityCases('adherence_analytics')) {
    it(`${c.file}: ${c.description}`, () => expect(run(c.input as Input)).toEqual(c.expected));
  }
});
