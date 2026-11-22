import type { ChatMessage, ChatConversationHistory } from '../entities/chat';

export interface SendClinicalMessageParams {
  readonly message: string;
  readonly consultationId?: string;
  readonly durationDays?: number;
  readonly painScale?: number;
}

export interface IChatRepository {
  loadLatestHistory(): Promise<ChatConversationHistory | null>;
  sendClinicalMessage(params: SendClinicalMessageParams): Promise<ChatMessage>;
}
