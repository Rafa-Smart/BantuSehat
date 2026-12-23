import type {
  ChatConversationHistory,
  ChatConversationSummary,
  ChatMessage,
} from '@/domain/entities/chat';
import type { IChatRepository, SendClinicalMessageParams } from '@/domain/repositories/chat-repository';
import { normalizeChatResultSources, type ChatResultSources } from '@/domain/chat/chat-result-context';
import { type ChatClient, DefaultChatClient, type PostChatMessagePayload, type ResultSourcesPayload } from './chat-client';
import {
  parseChatConversationListResponse,
  parseClinicalChatHistoryResponse,
  parseClinicalChatResponse,
} from './chat-mappers';

function toResultSourcesPayload(sources: ChatResultSources | undefined): ResultSourcesPayload | undefined {
  const clean = normalizeChatResultSources(sources);
  if (!clean) return undefined;
  const list = (ids: readonly string[] | undefined) => (ids && ids.length > 0 ? [...ids] : undefined);
  return {
    screening_record_id: clean.screeningRecordId,
    measurement_record_ids: list(clean.measurementRecordIds),
    lab_record_ids: list(clean.labRecordIds),
    skin_record_ids: list(clean.skinRecordIds),
    wound_record_ids: list(clean.woundRecordIds),
  };
}

export class ChatRepositoryImpl implements IChatRepository {
  constructor(private readonly client: ChatClient = new DefaultChatClient()) {}

  async loadLatestHistory(): Promise<ChatConversationHistory | null> {
    const raw = await this.client.getLatestChatHistory();
    return parseClinicalChatHistoryResponse(raw);
  }

  async listConversations(): Promise<ChatConversationSummary[]> {
    if (!this.client.listChatHistory) return [];
    const raw = await this.client.listChatHistory();
    return parseChatConversationListResponse(raw);
  }

  async loadConversationById(consultationId: string): Promise<ChatConversationHistory | null> {
    if (!this.client.getChatHistoryById) return null;
    const raw = await this.client.getChatHistoryById(consultationId);
    return parseClinicalChatHistoryResponse(raw);
  }

  async sendClinicalMessage(params: SendClinicalMessageParams): Promise<ChatMessage> {
    try {
      const sc = params.screeningContext;
      const payload: PostChatMessagePayload = {
        message: params.message,
        consultation_id: params.consultationId,
        duration_days: params.durationDays,
        pain_scale: params.painScale,
        mode: params.mode,
        deepen_round: params.deepenRound,
        include_profile: params.includeProfile ? true : undefined,
        soap_record_id: params.soapRecordId,
        soap_group_ids: params.soapGroupIds && params.soapGroupIds.length > 0
          ? [...params.soapGroupIds]
          : undefined,
        soap_record_ids: params.soapRecordIds && params.soapRecordIds.length > 0
          ? [...params.soapRecordIds]
          : undefined,
        result_sources: toResultSourcesPayload(params.resultSources),
        clarification_answers:
          params.clarificationAnswers && params.clarificationAnswers.length > 0
            ? params.clarificationAnswers.map((item) => ({
                question_id: item.questionId,
                question: item.question,
                answer: item.answer,
              }))
            : undefined,
        screening_context: sc
          ? {
              context_type: sc.contextType,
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
              scans: sc.scans && sc.scans.length > 0
                ? sc.scans.map((scan) => ({ tab: scan.tab, label: scan.label }))
                : undefined,
            }
          : undefined,
      };

      const raw =
        params.onThinkingStep && this.client.postChatMessageStream
          ? await this.client.postChatMessageStream(payload, params.onThinkingStep)
          : await this.client.postChatMessage(payload);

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
