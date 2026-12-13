import type { ChatMessage } from '@/domain/entities/chat';

export const CHAT_SEND_FALLBACK_ERROR = 'Pesan belum terkirim. Terjadi gangguan pada koneksi atau server.';
export const CHAT_CONSENT_REQUIRED_ERROR =
  'Persetujuan privasi aktif diperlukan sebelum fitur kesehatan digunakan. Silakan buka halaman /consent untuk menyetujui pemrosesan data medis.';

/** Teks galat untuk pesan AI bertanda galat: galat persetujuan/403 diganti teks persetujuan privasi. */
export function resolveChatSendErrorText(err: unknown): string {
  const rawMsg = err instanceof Error && err.message ? err.message : CHAT_SEND_FALLBACK_ERROR;
  const lower = rawMsg.toLowerCase();
  const isConsent =
    lower.includes('persetujuan') ||
    lower.includes('privasi') ||
    lower.includes('403') ||
    lower.includes('forbidden');
  return isConsent ? CHAT_CONSENT_REQUIRED_ERROR : rawMsg;
}

export function buildUserChatMessage(params: {
  messageCount: number;
  text: string;
  consultationId: string | undefined;
  timestamp: Date;
}): ChatMessage {
  return {
    id: `u-${params.messageCount + 1}-${params.text.length}`,
    consultationId: params.consultationId,
    sender: 'user',
    text: params.text,
    timestamp: params.timestamp,
    urgency: 'unknown',
    isEmergency: false,
    citations: [],
  };
}

export function buildErrorChatMessage(params: {
  messageCount: number;
  err: unknown;
  consultationId: string | undefined;
  timestamp: Date;
}): ChatMessage {
  return {
    id: `err-${params.messageCount + 1}`,
    consultationId: params.consultationId,
    sender: 'ai',
    text: resolveChatSendErrorText(params.err),
    timestamp: params.timestamp,
    urgency: 'unknown',
    isEmergency: false,
    isError: true,
    citations: [],
  };
}
