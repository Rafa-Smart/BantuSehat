import type {
  ScreeningEvaluation,
  ScreeningModule,
} from '@/domain/entities/screening';
import type {
  IScreeningRepository,
  NextQuestionResult,
} from '@/domain/repositories/screening-repository';
import {
  DefaultScreeningClient,
  type ScreeningClient,
} from './screening-client';
import {
  mapScreeningEvaluation,
  mapScreeningModule,
  mapScreeningQuestion,
} from './screening-mappers';

export class ScreeningRepositoryImpl implements IScreeningRepository {
  constructor(
    private readonly client: ScreeningClient = new DefaultScreeningClient(),
  ) {}

  async getModules(): Promise<ScreeningModule[]> {
    const raw = await this.client.getModules();
    if (!Array.isArray(raw)) return [];
    return raw.map(mapScreeningModule);
  }

  async getNextQuestion(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<NextQuestionResult> {
    const raw = (await this.client.getNextQuestion(moduleId, answers)) as Record<
      string,
      unknown
    >;
    const isComplete = Boolean(raw.is_complete ?? raw.isComplete ?? false);
    const question = mapScreeningQuestion(raw.question);
    return { question, isComplete };
  }

  async evaluate(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<ScreeningEvaluation> {
    const raw = await this.client.evaluate(moduleId, answers);
    return mapScreeningEvaluation(raw);
  }
}
