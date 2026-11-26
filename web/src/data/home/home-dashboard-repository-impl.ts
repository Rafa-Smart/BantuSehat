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
      if (!Array.isArray(parsed)) return [];
      return parsed.map((item: Record<string, unknown>) => {
        if (typeof item.timeOfDay === 'string') {
          return item as unknown as ReminderItem;
        }
        const firstTime =
          Array.isArray(item.times) && item.times.length > 0 && typeof item.times[0] === 'string'
            ? item.times[0]
            : '08:00';
        return {
          id: typeof item.id === 'string' ? item.id : `rem-${Date.now()}`,
          title: typeof item.title === 'string' ? item.title : 'Pengingat Terapi',
          dosage:
            typeof item.instructions === 'string'
              ? item.instructions
              : typeof item.dosage === 'string'
                ? item.dosage
                : 'Sesuai anjuran',
          timeOfDay: firstTime,
          daysOfWeek: Array.isArray(item.daysOfWeek) ? (item.daysOfWeek as number[]) : [0, 1, 2, 3, 4, 5, 6],
          enabled: item.enabled !== false,
          type: item.type === 'wound_care' ? 'wound_care' : 'medicine',
        };
      });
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
      if (!Array.isArray(parsed)) return [];
      return parsed.flatMap((item: Record<string, unknown>) => {
        if (typeof item.scheduledAt === 'string') return [item as unknown as AdherenceLogItem];
        if (typeof item.actionDateIso !== 'string' || typeof item.actionTime !== 'string') return [];
        const scheduledAt = `${item.actionDateIso}T${item.actionTime}:00`;
        return [{
          id: typeof item.id === 'string' ? item.id : scheduledAt,
          reminderId: typeof item.reminderId === 'string' ? item.reminderId : '',
          scheduledAt,
          takenAt: item.status === 'taken' ? scheduledAt : null,
          status: item.status === 'missed' ? 'missed' as const : 'taken' as const,
        }];
      });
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
    const greeting = `${generateGreeting(now)}, Pasien BantuSehat`;

    return {
      greeting,
      nextReminder,
      activeRemindersCount: activeReminders.length,
      streak,
      lastSoapRecordDate: lastSoapDate,
    };
  }
}
