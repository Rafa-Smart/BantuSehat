// Harness characterization beranda (Task 12): HomeDashboard dan PatientDashboardClone.
// Fake composition home/soap/screening/reminders/community/router merekam panggilan; skenario menekan SETIAP tombol
// berurutan (indeks dihitung ulang tiap langkah) sehingga semua cabang interaksi yang terlihat terkunci.
import type { DashboardSummary } from '@/domain/entities/home-dashboard';
import type { PatientReminder } from '@/domain/entities/reminder';
import { createRecordingFake, type RecordedCall } from './support/recording-fake';
import type { SuiteDriver, SuiteScenario } from './support/screen-suite';

export const calls: RecordedCall[] = [];

export const data = {
  summary: null as DashboardSummary | null,
  reminders: [] as PatientReminder[],
  logs: [] as unknown[],
  appointments: [] as unknown[],
  soaps: [] as unknown[],
  screening: { records: [] as unknown[] },
  readiness: { ok: true } as unknown,
};

export function resetData(): void {
  data.summary = null;
  data.reminders = [];
  data.logs = [];
  data.appointments = [];
  data.soaps = [];
  data.screening = { records: [] };
  data.readiness = { ok: true };
  homeFake.reset();
  soapFake.reset();
  screeningFake.reset();
  remindersFake.reset();
  communityFake.reset();
  routerFake.reset();
}

export const homeFake = createRecordingFake(
  'home',
  {
    getSummary: async () => {
      if (!data.summary) throw new Error('ringkasan tidak tersedia');
      return data.summary;
    },
    checkServerReadiness: async () => data.readiness,
  },
  calls,
);

class FakeHomeRepository {
  getSummary() {
    return homeFake.exports.getSummary();
  }
}

export const homeModule = {
  HomeDashboardRepositoryImpl: FakeHomeRepository,
  checkServerReadiness: (...args: unknown[]) => homeFake.exports.checkServerReadiness(...(args as [])),
};

export const soapFake = createRecordingFake(
  'soap',
  {
    loadSoapHistorySummaries: async () => data.soaps,
    loadSoapHistoryRecord: async (_id: string) => ({ record_id: 'soap-1', soap: { subjective: 'Demam 3 hari', objective: '', assessment: 'Observasi', plan: 'Istirahat' } }),
  },
  calls,
);

export const screeningFake = createRecordingFake('screening', { getHistory: async () => data.screening }, calls);

class FakeScreeningRepository {
  getHistory() {
    return screeningFake.exports.getHistory();
  }
}

export const screeningModule = { ScreeningRepositoryImpl: FakeScreeningRepository };

export const remindersFake = createRecordingFake(
  'reminders',
  {
    readPatientReminders: () => data.reminders,
    readAdherenceLogs: () => data.logs,
  },
  calls,
);

export const communityFake = createRecordingFake(
  'community',
  { communityRequest: async (_path: string) => data.appointments },
  calls,
);

export const routerFake = createRecordingFake(
  'router',
  { push: (_h: string) => undefined, replace: (_h: string) => undefined, refresh: () => undefined, back: () => undefined, prefetch: (_h: string) => undefined },
  calls,
);

export const EMPTY_SUMMARY: DashboardSummary = {
  greeting: 'Selamat pagi',
  nextReminder: null,
  upcomingReminders: [],
  activeRemindersCount: 0,
  streak: { currentStreakDays: 0, longestStreakDays: 0, totalTaken: 0, totalScheduled: 0, adherencePercentage: 0, last7Days: [] },
  lastSoapRecordDate: null,
};

const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export const FULL_SUMMARY: DashboardSummary = {
  greeting: 'Selamat pagi, Budi',
  nextReminder: { id: 'r-1', medicineName: 'Metformin', dosage: '500 mg', scheduleTime: '13:00', type: 'medicine', scheduledDateTimeIso: '2026-01-15T06:00:00.000Z' },
  upcomingReminders: [
    { id: 'r-1', medicineName: 'Metformin', dosage: '500 mg', scheduleTime: '13:00', type: 'medicine', scheduledDateTimeIso: '2026-01-15T06:00:00.000Z' },
    { id: 'r-2', medicineName: 'Rawat luka kaki', dosage: '', scheduleTime: '19:00', type: 'wound_care', scheduledDateTimeIso: '2026-01-15T12:00:00.000Z' },
  ],
  activeRemindersCount: 2,
  streak: {
    currentStreakDays: 4,
    longestStreakDays: 9,
    totalTaken: 18,
    totalScheduled: 21,
    adherencePercentage: 86,
    last7Days: DAYS.map((dayLabel, i) => ({ dateIso: `2026-01-${String(9 + i).padStart(2, '0')}`, dayLabel, status: (['taken', 'taken', 'missed', 'taken', 'pending', 'none', 'taken'] as const)[i]! })),
  },
  lastSoapRecordDate: '2026-01-14T03:00:00.000Z',
};

export function fillData(): void {
  data.summary = { ...FULL_SUMMARY, greeting: 'Selamat siang, Budi' };
  data.reminders = [
    { id: 'r-1', title: 'Metformin 500 mg', type: 'medicine', times: ['08:00', '13:00'], startDate: '2026-01-01', enabled: true, createdAtIso: '2026-01-01T00:00:00.000Z' },
    { id: 'r-2', title: 'Rawat luka', type: 'wound_care', times: ['19:00'], startDate: '2026-01-10', endDate: '2026-01-20', enabled: true, createdAtIso: '2026-01-10T00:00:00.000Z' },
    { id: 'r-3', title: 'Vitamin', type: 'medicine', times: ['07:00'], startDate: '2026-01-01', enabled: false, createdAtIso: '2026-01-01T00:00:00.000Z' },
  ] as PatientReminder[];
  data.logs = [{ id: 'l-1', reminderId: 'r-1', reminderTitle: 'Metformin 500 mg', actionDateIso: '2026-01-15', actionTime: '08:05', scheduledTime: '08:00', status: 'taken' }];
  data.appointments = [
    { id: 'a-1', status: 'confirmed', note: '', doctor_id: 'd-1', patient_id: 'u-1', doctor_name: 'dr. Ayu', doctor_slots: { id: 's-1', starts_at: '2026-01-15T07:30:00.000Z', ends_at: '2026-01-15T08:00:00.000Z' } },
    { id: 'a-2', status: 'confirmed', note: '', doctor_id: 'd-2', patient_id: 'u-1', doctor_slots: { id: 's-2', starts_at: '2026-01-17T02:00:00.000Z', ends_at: '2026-01-17T02:30:00.000Z' } },
    { id: 'a-3', status: 'requested', note: '', doctor_id: 'd-3', patient_id: 'u-1', doctor_slots: { id: 's-3', starts_at: '2026-01-16T02:00:00.000Z', ends_at: '2026-01-16T02:30:00.000Z' } },
  ];
  data.soaps = [
    { recordId: 'soap-0', recordNumber: 'SOAP-0', createdAt: '2026-01-10T03:00:00.000Z', chiefComplaint: 'Batuk', clinicalSummary: 'ISPA ringan', version: 1, entriesCount: 1 },
    { recordId: 'soap-1', recordNumber: 'SOAP-1', createdAt: '2026-01-14T03:00:00.000Z', chiefComplaint: 'Demam', clinicalSummary: 'Observasi demam', version: 2, entriesCount: 3 },
  ];
  data.screening = { records: [{ id: 'h-1', createdAt: '2026-01-12T03:00:00.000Z' }, { id: 'h-2', createdAt: '2026-01-13T03:00:00.000Z' }] };
}

/** Tekan setiap tombol berurutan; indeks dihitung ulang tiap langkah (modal/tab dapat mengubah daftar). */
export async function clickEveryButton(d: SuiteDriver, max: number): Promise<void> {
  for (let i = 0; i < max; i += 1) {
    const buttons = d.root.querySelectorAll('button');
    if (i >= buttons.length) return;
    const text = (buttons[i]!.textContent ?? '').trim().slice(0, 40) || buttons[i]!.getAttribute('aria-label') || `#${i}`;
    await d.clickSelector('button', `tombol ${i}: ${text}`, i);
  }
}

export type Scenario<P> = SuiteScenario<P>;
