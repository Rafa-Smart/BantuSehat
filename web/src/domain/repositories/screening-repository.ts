import type {
  ScreeningEvaluation,
  ScreeningModule,
  ScreeningQuestion,
} from '../entities/screening';

export interface NextQuestionResult {
  question: ScreeningQuestion | null;
  isComplete: boolean;
}

export interface ScreeningHandshakeSession {
  handshakeId: string;
  pin: string;
  expiresAt: string;
  webReviewUrl?: string;
}

export interface IScreeningRepository {
  getModules(): Promise<ScreeningModule[]>;
  getNextQuestion(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<NextQuestionResult>;
  evaluate(
    moduleId: string,
    answers: Record<string, unknown>,
  ): Promise<ScreeningEvaluation>;
  createHandshakeSession(
    soapBundle: Record<string, unknown>,
  ): Promise<ScreeningHandshakeSession>;
}
