import type {
  IScreeningRepository,
  NextQuestionResult,
} from '../repositories/screening-repository';

export class GetNextScreeningQuestionUseCase {
  constructor(private readonly repository: IScreeningRepository) {}

  async execute(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<NextQuestionResult> {
    return this.repository.getNextQuestion(moduleId, answers);
  }
}
