import type { ScreeningHistoryResult } from '../entities/screening';
import type { IScreeningRepository } from '../repositories/screening-repository';

export class GetScreeningHistoryUseCase {
  constructor(private readonly repository: IScreeningRepository) {}

  async execute(moduleId?: string, category?: string): Promise<ScreeningHistoryResult> {
    return this.repository.getHistory(moduleId, category);
  }
}
