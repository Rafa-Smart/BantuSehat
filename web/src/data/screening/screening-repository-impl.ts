import type {
  ScreeningEvaluation,
  ScreeningModule,
} from '@/domain/entities/screening';
import type {
  IScreeningRepository,
  NextQuestionResult,
  ScreeningHandshakeSession,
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
    const isComplete = Boolean(
      raw.is_completed ?? raw.isCompleted ?? raw.is_complete ?? raw.isComplete ?? false,
    );
    const question = mapScreeningQuestion(
      raw.next_question ?? raw.nextQuestion ?? raw.question,
    );
    return { question, isComplete };
  }

  async evaluate(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<ScreeningEvaluation> {
    const raw = await this.client.evaluate(moduleId, answers);
    return mapScreeningEvaluation(raw);
  }

  async createHandshakeSession(
    soapBundle: Record<string, unknown>,
  ): Promise<ScreeningHandshakeSession> {
    const raw = (await this.client.createHandshakeSession(soapBundle)) as Record<
      string,
      unknown
    >;
    return {
      handshakeId: String(raw.handshake_id ?? raw.handshakeId ?? ''),
      pin: String(raw.pin ?? ''),
      expiresAt: String(raw.expires_at ?? raw.expiresAt ?? ''),
      webReviewUrl:
        typeof raw.web_review_url === 'string'
          ? raw.web_review_url
          : typeof raw.webReviewUrl === 'string'
            ? raw.webReviewUrl
            : undefined,
    };
  }
}
