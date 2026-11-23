import type { ScreeningModule } from '../entities/screening';
import type { IScreeningRepository } from '../repositories/screening-repository';

export class GetScreeningModulesUseCase {
  constructor(private readonly repository: IScreeningRepository) {}

  async execute(): Promise<ScreeningModule[]> {
    return this.repository.getModules();
  }
}
