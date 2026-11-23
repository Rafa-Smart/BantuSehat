import type { ScreeningEvaluation } from '../entities/screening';
import type { IScreeningRepository } from '../repositories/screening-repository';

export class EvaluateScreeningUseCase {
  constructor(private readonly repository: IScreeningRepository) {}

  async execute(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<ScreeningEvaluation> {
    return this.repository.evaluate(moduleId, answers);
  }
}
