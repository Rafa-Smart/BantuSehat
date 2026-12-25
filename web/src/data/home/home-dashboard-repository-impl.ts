import { accountScopedKey } from '@/data/storage/account-scope';
import {
  calculateAdherenceStreak,
  computeUpcomingReminders,
  computeNextReminder,
  generateGreeting,
  type AdherenceLogItem,
  type DashboardSummary,
  type ReminderItem,
} from '@/domain/entities/home-dashboard';
import type { IHomeDashboardRepository } from '@/domain/repositories/home-dashboard-repository';
import { syncRemindersWithCloud } from '@/data/reminders/reminder-cloud-sync';
import { readAdherenceLogs, readPatientReminders } from '@/data/reminders/local-reminder-store';

export interface HomeDashboardDataSource {
  getReminders: () => Promise<ReminderItem[]>;
  getAdherenceLogs: () => Promise<AdherenceLogItem[]>;
  getLastSoapRecordDate?: () => Promise<string | null>;
}

export class HomeDashboardRepositoryImpl implements IHomeDashboardRepository {
  private readonly dataSource: HomeDashboardDataSource;

  constructor(dataSource?: Partial<HomeDashboardDataSource>) {
    this.dataSource = {
      getReminders: dataSource?.getReminders ?? this.defaultGetReminders.bind(this),
      getAdherenceLogs: dataSource?.getAdherenceLogs ?? this.defaultGetAdherenceLogs.bind(this),
      getLastSoapRecordDate: dataSource?.getLastSoapRecordDate ?? this.defaultGetLastSoapRecordDate.bind(this),
    };
  }

  private async defaultGetReminders(): Promise<ReminderItem[]> {
    if (typeof window === 'undefined') return [];
    try {
      await syncRemindersWithCloud();
      return readPatientReminders().map((item) => ({
        id: item.id,
        title: item.title,
        dosage: item.instructions ?? 'Sesuai anjuran',
        timeOfDay: item.times[0] ?? '08:00',
        times: item.times,
        startDate: item.startDate,
        endDate: item.endDate,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        enabled: item.enabled,
        type: item.type === 'wound_care' ? 'wound_care' : 'medicine',
      }));
    } catch {
      return [];
    }
  }

  private async defaultGetAdherenceLogs(): Promise<AdherenceLogItem[]> {
    if (typeof window === 'undefined') return [];
    try {
      return readAdherenceLogs().map((item) => {
        const scheduledAt = `${item.actionDateIso}T${item.actionTime}:00`;
        return {
          id: item.id,
          reminderId: item.reminderId,
          scheduledAt,
          takenAt: item.status === 'taken' ? scheduledAt : null,
          status: item.status === 'missed' ? 'missed' as const : 'taken' as const,
        };
      });
    } catch {
      return [];
    }
  }

  private async defaultGetLastSoapRecordDate(): Promise<string | null> {
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem(accountScopedKey('healty_last_soap_date'));
    } catch {
      return null;
    }
  }

  async getSummary(): Promise<DashboardSummary> {
    const now = new Date();
    const [reminders, logs, lastSoapDate] = await Promise.all([
      this.dataSource.getReminders(),
      this.dataSource.getAdherenceLogs(),
      this.dataSource.getLastSoapRecordDate ? this.dataSource.getLastSoapRecordDate() : Promise.resolve(null),
    ]);

    const activeReminders = reminders.filter((r) => r.enabled);
    const upcomingReminders = computeUpcomingReminders(reminders, now);
    const nextReminder = upcomingReminders[0] ?? computeNextReminder(reminders, now);
    const streak = calculateAdherenceStreak(logs, now);
    const greeting = `${generateGreeting(now)}, Pasien BantuSehat`;

    return {
      greeting,
      nextReminder,
      upcomingReminders,
      activeRemindersCount: activeReminders.length,
      streak,
      lastSoapRecordDate: lastSoapDate,
    };
  }
}
