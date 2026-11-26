import type { ChatConversationHistory, ChatMessage } from '@/domain/entities/chat';
import type { IChatRepository, SendClinicalMessageParams } from '@/domain/repositories/chat-repository';
import { type ChatClient, DefaultChatClient } from './chat-client';
import { parseClinicalChatHistoryResponse, parseClinicalChatResponse } from './chat-mappers';

export class ChatRepositoryImpl implements IChatRepository {
  constructor(private readonly client: ChatClient = new DefaultChatClient()) {}

  async loadLatestHistory(): Promise<ChatConversationHistory | null> {
    const raw = await this.client.getLatestChatHistory();
    return parseClinicalChatHistoryResponse(raw);
  }

  async sendClinicalMessage(params: SendClinicalMessageParams): Promise<ChatMessage> {
    try {
      const sc = params.screeningContext;
      const raw = await this.client.postChatMessage({
        message: params.message,
        consultation_id: params.consultationId,
        duration_days: params.durationDays,
        pain_scale: params.painScale,
        screening_context: sc
          ? {
              module_id: sc.moduleId,
              module_title: sc.moduleTitle,
              risk_level: sc.riskLevel,
              score: sc.score,
              summary_highlight: sc.summaryHighlight,
              recommended_scan_tab: sc.recommendedScanTab,
              known_duration_days: sc.knownDurationDays,
              known_pain_scale: sc.knownPainScale,
              red_flags: [...sc.redFlags],
              triggered_rules: [...sc.triggeredRules],
              answered_facts: sc.answeredFacts.map((fact) => ({
                question_id: fact.questionId,
                label: fact.label,
                answer_summary: fact.answerSummary,
              })),
            }
          : undefined,
      });

      return parseClinicalChatResponse(raw);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Layanan konsultasi gagal merespons.';

      return {
        id: `err-${Date.now()}`,
        consultationId: params.consultationId,
        conversationPersisted: false,
        sender: 'ai',
        text: `Pesan belum terkirim. Gagal memproses permintaan klinis: ${errorMessage}. Periksa koneksi internet lalu coba lagi.`,
        timestamp: new Date(),
        urgency: 'unknown',
        isEmergency: false,
        isError: true,
        citations: [],
      };
    }
  }
}
