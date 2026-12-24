// Kontrak paritas kalender jadwal dokter (pengulangan slot, slot terdekat, periode, durasi).
// Waktu ditulis lokal tanpa zona agar hasil sama di zona waktu mana pun.
// Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/schedule.test.ts
// Flutter: mobile/test/parity/schedule_test.dart
import { describe, expect, it } from 'vitest';
import type { DoctorSlot } from '@/domain/entities/community';
import {
  expandSlotStarts, formatNextSlot, groupSlotsByPeriod, nextAvailableSlots, slotDurationMinutes, toDayKey,
} from '@/domain/community/schedule-calendar';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';
const pad = (n: number) => String(n).padStart(2, '0');
const local = (d: Date) => `${toDayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

type SlotIn = { id: string; starts_at: string; ends_at: string; booking_status: string | null };
const slots = (list: SlotIn[]) => list.map((s) => ({ ...s, kind: 'video', location: '' })) as unknown as DoctorSlot[];

const S = (id: string, start: string, end: string, booked: string | null = null): SlotIn => ({ id, starts_at: start, ends_at: end, booking_status: booked });
const SLOTS = [
  S('a', '2026-12-22T08:00:00', '2026-12-22T08:30:00'), S('b', '2026-12-22T13:00:00', '2026-12-22T13:45:00'),
  S('c', '2026-12-22T17:00:00', '2026-12-22T17:15:00'), S('d', '2026-12-23T09:00:00', '2026-12-23T09:30:00', 'confirmed'),
  S('e', '2026-12-21T09:00:00', '2026-12-21T09:30:00'), S('f', '2026-12-26T19:30:00', '2026-12-26T20:00:00'),
];

const FEATURES = {
  slot_recurrence: {
    fn: (i: { fromDay: string; toDay: string; weekdays: number[]; startTime: string; endTime: string; durationMinutes: number }) => ({ starts: expandSlotStarts(i).map(local) }),
    cases: [
      { description: 'senin & rabu 09:00-10:00 per 30 menit', input: { fromDay: '2026-12-21', toDay: '2026-12-27', weekdays: [1, 3], startTime: '09:00', endTime: '10:00', durationMinutes: 30 } },
      { description: 'jendela tidak habis dibagi durasi', input: { fromDay: '2026-12-22', toDay: '2026-12-22', weekdays: [2], startTime: '13:00', endTime: '14:10', durationMinutes: 45 } },
      { description: 'minggu (0) termasuk', input: { fromDay: '2026-12-26', toDay: '2026-12-28', weekdays: [0, 6], startTime: '19:00', endTime: '20:00', durationMinutes: 15 } },
      { description: 'batas maksimal 60 slot', input: { fromDay: '2026-12-01', toDay: '2026-12-31', weekdays: [0, 1, 2, 3, 4, 5, 6], startTime: '08:00', endTime: '12:00', durationMinutes: 15 } },
    ],
  },
  slot_next_available: {
    fn: (i: { now: string; limit: number }) => ({ ids: nextAvailableSlots(slots(SLOTS), new Date(i.now), i.limit).map((s) => s.id) }),
    cases: [
      { description: 'lewati yang lalu & sudah dipesan', input: { now: '2026-12-22T10:00:00', limit: 5 } },
      { description: 'batas jumlah', input: { now: '2026-12-20T00:00:00', limit: 2 } },
    ],
  },
  slot_periods: {
    fn: () => {
      const g = groupSlotsByPeriod(slots(SLOTS));
      return { pagi: g.pagi.map((s) => s.id), siang: g.siang.map((s) => s.id), malam: g.malam.map((s) => s.id) };
    },
    cases: [{ description: 'pagi <12, siang 12-16, malam >=17', input: {} }],
  },
  slot_label_duration: {
    fn: (i: { iso: string; end: string; now: string }) => ({
      label: formatNextSlot(i.iso, new Date(i.now)),
      minutes: slotDurationMinutes({ starts_at: i.iso, ends_at: i.end }),
    }),
    cases: [
      { description: 'hari ini', input: { iso: '2026-12-22T14:00:00', end: '2026-12-22T14:30:00', now: '2026-12-22T08:00:00' } },
      { description: 'besok', input: { iso: '2026-12-23T09:05:00', end: '2026-12-23T09:50:00', now: '2026-12-22T23:00:00' } },
      { description: 'lusa ke atas', input: { iso: '2026-12-28T07:30:00', end: '2026-12-28T07:45:00', now: '2026-12-22T08:00:00' } },
      { description: 'durasi dengan detik dibulatkan', input: { iso: '2026-12-24T10:00:00', end: '2026-12-24T10:29:45', now: '2026-12-22T08:00:00' } },
    ],
  },
};

describe('parity: schedule calendar', () => {
  for (const [feature, { fn, cases }] of Object.entries(FEATURES)) {
    if (RECORD) {
      it(`record ${feature}`, () => recordParityCases(feature, cases, fn as (input: unknown) => unknown));
      continue;
    }
    for (const c of loadParityCases(feature)) {
      it(`${feature}/${c.file}: ${c.description}`, () => expect((fn as (input: unknown) => unknown)(c.input)).toEqual(c.expected));
    }
  }
});
