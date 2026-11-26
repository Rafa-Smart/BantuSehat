import { describe, expect, it } from 'vitest';
import type { DashboardSummary } from '@/domain/entities/home-dashboard';
import { HomeReminderCard } from '@/presentation/home/home-reminder-card';
import { render } from '../helpers/render';

describe('HomeReminderCard Component', () => {
  it('renders default empty state when there are no reminders', () => {
    const summary: DashboardSummary = {
      greeting: 'Selamat pagi, Pasien BantuSehat',
      nextReminder: null,
      activeRemindersCount: 0,
      streak: {
        currentStreakDays: 0,
        longestStreakDays: 0,
        totalTaken: 0,
        totalScheduled: 0,
        adherencePercentage: 100,
        last7Days: [
          { dateIso: '2026-11-16', dayLabel: 'Sen', status: 'none' },
          { dateIso: '2026-11-17', dayLabel: 'Sel', status: 'none' },
          { dateIso: '2026-11-18', dayLabel: 'Rab', status: 'none' },
          { dateIso: '2026-11-19', dayLabel: 'Kam', status: 'none' },
          { dateIso: '2026-11-20', dayLabel: 'Jum', status: 'none' },
          { dateIso: '2026-11-21', dayLabel: 'Sab', status: 'none' },
          { dateIso: '2026-11-22', dayLabel: 'Min', status: 'none' },
        ],
      },
      lastSoapRecordDate: null,
    };

    const res = render(<HomeReminderCard summary={summary} />);

    // Header
    expect(res.hasText('Jadwal Perawatan & Obat')).toBe(true);
    expect(res.hasText('Obat, perawatan, dan riwayat')).toBe(true);
    expect(res.hasText('Belum ada jadwal')).toBe(true);

    // Empty explanation & link
    expect(res.hasText('Atur jadwal obat dan perawatan')).toBe(true);
    expect(res.html).toContain('href="/app/pengingat"');
  });

  it('renders next scheduled reminder and 7-day adherence streak visualizer', () => {
    const summary: DashboardSummary = {
      greeting: 'Selamat siang, Pasien BantuSehat',
      nextReminder: {
        id: 'rem-1',
        medicineName: 'Amoxicillin 500mg',
        dosage: '1 tablet sesudah makan',
        scheduleTime: '13:00',
        type: 'medicine',
        scheduledDateTimeIso: '2026-11-22T13:00:00Z',
      },
      activeRemindersCount: 2,
      streak: {
        currentStreakDays: 5,
        longestStreakDays: 5,
        totalTaken: 5,
        totalScheduled: 6,
        adherencePercentage: 83,
        last7Days: [
          { dateIso: '2026-11-16', dayLabel: 'Sen', status: 'taken' },
          { dateIso: '2026-11-17', dayLabel: 'Sel', status: 'taken' },
          { dateIso: '2026-11-18', dayLabel: 'Rab', status: 'taken' },
          { dateIso: '2026-11-19', dayLabel: 'Kam', status: 'taken' },
          { dateIso: '2026-11-20', dayLabel: 'Jum', status: 'taken' },
          { dateIso: '2026-11-21', dayLabel: 'Sab', status: 'missed' },
          { dateIso: '2026-11-22', dayLabel: 'Min', status: 'pending' },
        ],
      },
      lastSoapRecordDate: null,
    };

    const res = render(<HomeReminderCard summary={summary} />);

    // Active status
    expect(res.hasText('2 Terjadwal')).toBe(true);

    // Next reminder details
    expect(res.hasText('Pengingat Berikutnya')).toBe(true);
    expect(res.hasText('Amoxicillin 500mg')).toBe(true);
    expect(res.hasText('13:00')).toBe(true);
    expect(res.hasText('1 tablet sesudah makan')).toBe(true);

    // Streak visualizer
    expect(res.hasText('Kepatuhan 7 Hari')).toBe(true);
    expect(res.hasText('83%')).toBe(true);
    expect(res.hasText('5 hari berturut-turut')).toBe(true);
  });
});
