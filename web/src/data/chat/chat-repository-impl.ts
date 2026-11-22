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
      const raw = await this.client.postChatMessage({
        message: params.message,
        consultation_id: params.consultationId,
        duration_days: params.durationDays,
        pain_scale: params.painScale,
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
