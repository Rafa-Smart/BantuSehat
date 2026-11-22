import {
  calculateAdherenceStreak,
  computeNextReminder,
  generateGreeting,
  type AdherenceLogItem,
  type DashboardSummary,
  type ReminderItem,
} from '@/domain/entities/home-dashboard';
import type { IHomeDashboardRepository } from '@/domain/repositories/home-dashboard-repository';

export interface HomeDashboardDataSource {
  getReminders: () => Promise<ReminderItem[]>;
  getAdherenceLogs: () => Promise<AdherenceLogItem[]>;
  getLastSoapRecordDate?: () => Promise<string | null>;
}

const LOCAL_STORAGE_REMINDERS_KEY = 'healty_reminders_v1';
const LOCAL_STORAGE_ADHERENCE_KEY = 'healty_adherence_logs_v1';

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
      const raw = window.localStorage.getItem(LOCAL_STORAGE_REMINDERS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private async defaultGetAdherenceLogs(): Promise<AdherenceLogItem[]> {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_ADHERENCE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private async defaultGetLastSoapRecordDate(): Promise<string | null> {
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem('healty_last_soap_date');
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
    const nextReminder = computeNextReminder(reminders, now);
    const streak = calculateAdherenceStreak(logs, now);
    const greeting = `${generateGreeting(now)}, Pasien HEALTY`;

    return {
      greeting,
      nextReminder,
      activeRemindersCount: activeReminders.length,
      streak,
      lastSoapRecordDate: lastSoapDate,
    };
  }
}
