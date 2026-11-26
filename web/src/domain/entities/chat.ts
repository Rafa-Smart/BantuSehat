export type TriageUrgencyLevel = 'unknown' | 'green' | 'yellow' | 'red';

export function parseTriageUrgencyLevel(val: string): TriageUrgencyLevel {
  switch (val.toLowerCase()) {
    case 'unknown':
      return 'unknown';
    case 'red':
      return 'red';
    case 'yellow':
      return 'yellow';
    case 'green':
      return 'green';
    default:
      throw new Error('Tingkat urgensi chatbot tidak dikenal.');
  }
}

export function getTriageUrgencyDisplayName(level: TriageUrgencyLevel): string {
  switch (level) {
    case 'unknown':
      return 'TRIASE BELUM DINILAI';
    case 'red':
      return 'KODE MERAH (DARURAT)';
    case 'yellow':
      return 'KODE KUNING (URGENT)';
    case 'green':
      return 'KODE HIJAU (STABIL)';
  }
}

export interface ClinicalCitation {
  readonly sourceTitle: string;
  readonly sourceChapter: string;
  readonly pageNumber: number;
  readonly sourceUrl: string;
}

export function formatClinicalCitation(citation: ClinicalCitation): string {
  if (!citation.sourceChapter || citation.sourceChapter.trim() === '') {
    return `${citation.sourceTitle} (Hal. ${citation.pageNumber})`;
  }
  return `${citation.sourceTitle} (${citation.sourceChapter}, Hal. ${citation.pageNumber})`;
}

export type ChatSuggestedActionKind =
  | 'quick_reply'
  | 'navigate'
  | 'open_parameters'
  | 'emergency_call';

export type ChatSuggestedActionTone = 'primary' | 'secondary' | 'danger';

export interface ChatSuggestedAction {
  readonly id: string;
  readonly label: string;
  readonly kind: ChatSuggestedActionKind;
  readonly tone: ChatSuggestedActionTone;
  readonly replyText?: string;
  readonly patchPainScale?: number;
  readonly patchDurationDays?: number;
  readonly href?: string;
}

export interface ChatFollowUpQuestion {
  readonly id: string;
  readonly question: string;
  readonly options: readonly string[];
  readonly allowCustom: boolean;
  readonly customPlaceholder?: string;
}

export interface ChatMessage {
  readonly id: string;
  readonly consultationId?: string;
  readonly conversationPersisted?: boolean;
  readonly sender: 'user' | 'ai';
  readonly text: string;
  readonly timestamp: Date;
  readonly urgency: TriageUrgencyLevel;
  readonly isEmergency: boolean;
  readonly isError?: boolean;
  readonly emergencyInstruction?: string;
  readonly citations: ClinicalCitation[];
  readonly suggestedActions?: readonly ChatSuggestedAction[];
  readonly followUpQuestions?: readonly ChatFollowUpQuestion[];
}

export interface ChatConversationHistory {
  readonly consultationId: string;
  readonly messages: ChatMessage[];
  readonly urgency: TriageUrgencyLevel;
  readonly isEmergency: boolean;
  readonly emergencyInstruction?: string;
}

export function createWelcomeChatMessage(): ChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    sender: 'ai',
    text: 'Halo! Saya Asisten Klinis HEALTY berstandar KMK No. 1186/2022. Ceritakan keluhan atau gejala yang Anda alami, dan saya akan memberikan informasi awal serta panduan pertolongan pertama terpercaya.',
    timestamp: new Date(),
    urgency: 'unknown',
    isEmergency: false,
    isError: false,
    citations: [],
  };
}
