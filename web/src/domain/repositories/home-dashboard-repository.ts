import type { DashboardSummary } from '../entities/home-dashboard';

export interface IHomeDashboardRepository {
  getSummary(): Promise<DashboardSummary>;
}
