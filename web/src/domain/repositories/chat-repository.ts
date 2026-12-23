import type {
  ChatClarificationAnswer,
  ChatConversationHistory,
  ChatConversationSummary,
  ChatMessage,
  ChatThinkingStep,
} from '../entities/chat';
import type { ChatScreeningContext } from '../entities/clinical-journey';
import type { ChatResultSources } from '../chat/chat-result-context';

export interface SendClinicalMessageParams {
  readonly message: string;
  readonly consultationId?: string;
  readonly durationDays?: number;
  readonly painScale?: number;
  readonly screeningContext?: ChatScreeningContext;
  /** Id rekam SOAP milik pengguna; backend memuat isi lengkapnya sebagai konteks. */
  readonly soapRecordId?: string;
  /** Grup SOAP yang dipilih pengguna sebagai konteks riwayat; maksimal SOAP_GROUPS_CHAT_LIMIT. */
  readonly soapGroupIds?: readonly string[];
  /** Rekam SOAP tunggal (tanpa grup) yang dipilih pengguna; maksimal SOAP_RECORDS_CHAT_LIMIT. */
  readonly soapRecordIds?: readonly string[];
  /** Hasil yang dibuka lewat tombol konsultasi; backend memuat isi lengkapnya. */
  readonly resultSources?: ChatResultSources;
  readonly mode?: 'standard' | 'deepen';
  readonly deepenRound?: number;
  readonly clarificationAnswers?: readonly ChatClarificationAnswer[];
  /** Opt-in pengguna: sertakan profil medis (tanpa identitas) agar AI tidak menanyakan ulang. */
  readonly includeProfile?: boolean;
  readonly onThinkingStep?: (step: ChatThinkingStep) => void;
}

export interface IChatRepository {
  loadLatestHistory(): Promise<ChatConversationHistory | null>;
  listConversations?(): Promise<ChatConversationSummary[]>;
  loadConversationById?(consultationId: string): Promise<ChatConversationHistory | null>;
  sendClinicalMessage(params: SendClinicalMessageParams): Promise<ChatMessage>;
}
