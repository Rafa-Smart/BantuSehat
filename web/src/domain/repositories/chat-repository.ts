import type { ChatMessage, ChatConversationHistory } from '../entities/chat';
import type { ChatScreeningContext } from '../entities/clinical-journey';

export interface SendClinicalMessageParams {
  readonly message: string;
  readonly consultationId?: string;
  readonly durationDays?: number;
  readonly painScale?: number;
  readonly screeningContext?: ChatScreeningContext;
}

export interface IChatRepository {
  loadLatestHistory(): Promise<ChatConversationHistory | null>;
  sendClinicalMessage(params: SendClinicalMessageParams): Promise<ChatMessage>;
}
