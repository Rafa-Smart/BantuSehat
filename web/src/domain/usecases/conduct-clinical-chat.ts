import type {
  ChatConversationHistory,
  ChatConversationSummary,
  ChatMessage,
} from '../entities/chat';
import type { IChatRepository, SendClinicalMessageParams } from '../repositories/chat-repository';

export class ConductClinicalChatUseCase {
  constructor(private readonly repository: IChatRepository) {}

  async loadLatestHistory(): Promise<ChatConversationHistory | null> {
    return this.repository.loadLatestHistory();
  }

  async listConversations(): Promise<ChatConversationSummary[]> {
    if (!this.repository.listConversations) return [];
    return this.repository.listConversations();
  }

  async loadConversationById(consultationId: string): Promise<ChatConversationHistory | null> {
    if (!this.repository.loadConversationById) return null;
    return this.repository.loadConversationById(consultationId);
  }

  async execute(params: SendClinicalMessageParams): Promise<ChatMessage> {
    const trimmed = params.message.trim();
    if (trimmed.length === 0) {
      throw new Error('Pesan klinis tidak boleh kosong');
    }

    // Fat usecase rules: sanitasi parameter pain scale (0-10) dan duration days (0-365)
    const sanitizedPain =
      params.painScale !== undefined
        ? Math.min(10, Math.max(0, Math.round(params.painScale)))
        : undefined;

    const sanitizedDuration =
      params.durationDays !== undefined
        ? Math.min(365, Math.max(0, Math.round(params.durationDays)))
        : undefined;

    return this.repository.sendClinicalMessage({
      message: trimmed,
      consultationId: params.consultationId,
      durationDays: sanitizedDuration,
      painScale: sanitizedPain,
      screeningContext: params.screeningContext,
      soapRecordId: params.soapRecordId,
      soapGroupIds: params.soapGroupIds,
      soapRecordIds: params.soapRecordIds,
      resultSources: params.resultSources,
      mode: params.mode,
      deepenRound: params.deepenRound,
      clarificationAnswers: params.clarificationAnswers,
      includeProfile: params.includeProfile,
      onThinkingStep: params.onThinkingStep,
    });
  }
}
