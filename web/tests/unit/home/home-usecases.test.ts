import { describe, expect, it, vi } from 'vitest';
import { HomeDashboardRepositoryImpl } from '@/data/home/home-dashboard-repository-impl';
import {
  calculateAdherenceStreak,
  computeNextReminder,
  type ReminderItem,
  type AdherenceLogItem,
} from '@/domain/entities/home-dashboard';
import { GetHomeDashboardSummaryUseCase } from '@/domain/usecases/get-home-dashboard-summary';

describe('Home Dashboard Domain & Use Cases', () => {
  it('calculates 7-day adherence streak correctly from adherence logs', () => {
    const today = new Date('2026-11-22T10:00:00Z');
    const logs: AdherenceLogItem[] = [
      { id: '1', reminderId: 'r1', scheduledAt: '2026-11-22T08:00:00Z', takenAt: '2026-11-22T08:05:00Z', status: 'taken' },
      { id: '2', reminderId: 'r1', scheduledAt: '2026-11-21T08:00:00Z', takenAt: '2026-11-21T08:10:00Z', status: 'taken' },
      { id: '3', reminderId: 'r1', scheduledAt: '2026-11-20T08:00:00Z', takenAt: '2026-11-20T08:15:00Z', status: 'taken' },
      { id: '4', reminderId: 'r1', scheduledAt: '2026-11-19T08:00:00Z', takenAt: null, status: 'missed' },
    ];

    const streak = calculateAdherenceStreak(logs, today);

    expect(streak.currentStreakDays).toBe(3);
    expect(streak.last7Days).toHaveLength(7);
    expect(streak.totalTaken).toBe(3);
    expect(streak.totalScheduled).toBe(4);
    expect(streak.adherencePercentage).toBe(75);
  });

  it('does not invent an adherence streak when no activity exists', () => {
    const streak = calculateAdherenceStreak([], new Date('2026-11-22T10:00:00Z'));
    expect(streak.adherencePercentage).toBe(0);
    expect(streak.longestStreakDays).toBe(0);
  });

  it('reads saved reminder activity in the format written by the web screen', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const storage = new Map([
      ['healty_reminders_v1', '[]'],
      ['healty_adherence_logs_v1', JSON.stringify([{ id: 'log-1', reminderId: 'r1', reminderTitle: 'Obat', actionDateIso: today, actionTime: '08:00', status: 'taken' }])],
    ]);
    const mockLocalStorage = { getItem: (key: string) => storage.get(key) ?? null };
    vi.stubGlobal('localStorage', mockLocalStorage);
    vi.stubGlobal('window', { localStorage: mockLocalStorage });
    try {
      const summary = await new HomeDashboardRepositoryImpl().getSummary();
      expect(summary.streak.totalTaken).toBe(1);
      expect(summary.streak.adherencePercentage).toBe(100);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('computes next upcoming reminder occurrence correctly', () => {
    // 09:30 in local timezone
    const now = new Date(2026, 10, 22, 9, 30);
    const reminders: ReminderItem[] = [
      {
        id: 'r1',
        title: 'Amoxicillin 500mg',
        dosage: '1 tablet sesudah makan',
        timeOfDay: '12:00',
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        enabled: true,
        type: 'medicine',
      },
      {
        id: 'r2',
        title: 'Paracetamol 500mg',
        dosage: '1 tablet bila demam',
        timeOfDay: '18:00',
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        enabled: true,
        type: 'medicine',
      },
      {
        id: 'r3',
        title: 'Perban Steril Luka',
        dosage: 'Ganti kasa & cuci NaCl',
        timeOfDay: '08:00',
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        enabled: true,
        type: 'wound_care',
      },
    ];

    const next = computeNextReminder(reminders, now);
    expect(next).not.toBeNull();
    expect(next?.id).toBe('r1');
    expect(next?.medicineName).toBe('Amoxicillin 500mg');
    expect(next?.scheduleTime).toBe('12:00');
    expect(next?.type).toBe('medicine');
  });

  it('provides default fallback summary when local data is empty', async () => {
    const repo = new HomeDashboardRepositoryImpl({
      getReminders: async () => [],
      getAdherenceLogs: async () => [],
    });
    const useCase = new GetHomeDashboardSummaryUseCase(repo);

    const summary = await useCase.execute();

    expect(summary.nextReminder).toBeNull();
    expect(summary.activeRemindersCount).toBe(0);
    expect(summary.streak.currentStreakDays).toBe(0);
    expect(summary.streak.last7Days).toHaveLength(7);
    expect(summary.greeting).toMatch(/(Selamat pagi|Selamat siang|Selamat sore|Selamat malam)/);
    expect(summary.greeting).toContain('Pasien BantuSehat');
  });
});
