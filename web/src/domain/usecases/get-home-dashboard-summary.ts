import type { DashboardSummary } from '../entities/home-dashboard';
import type { IHomeDashboardRepository } from '../repositories/home-dashboard-repository';

export class GetHomeDashboardSummaryUseCase {
  constructor(private readonly repository: IHomeDashboardRepository) {}

  async execute(): Promise<DashboardSummary> {
    return this.repository.getSummary();
  }
}
