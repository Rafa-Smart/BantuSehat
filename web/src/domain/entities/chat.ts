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
      return 'TINGKAT URGENSI BELUM DINILAI';
    case 'red':
      return 'DARURAT (KODE MERAH)';
    case 'yellow':
      return 'PERLU SEGERA (KODE KUNING)';
    case 'green':
      return 'STABIL (KODE HIJAU)';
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
  readonly deepenRound?: number;
}

export type ChatFollowUpInputType = 'single' | 'multi' | 'scale' | 'duration' | 'text';

export interface ChatFollowUpQuestion {
  readonly id: string;
  readonly question: string;
  readonly options: readonly string[];
  readonly allowCustom: boolean;
  readonly customPlaceholder?: string;
  readonly inputType?: ChatFollowUpInputType;
}

export interface ChatThinkingStep {
  readonly id: string;
  readonly label: string;
  readonly status: 'pending' | 'active' | 'done';
  readonly detail?: string;
}

export interface ChatClarificationAnswer {
  readonly questionId: string;
  readonly question?: string;
  readonly answer: string;
}

export interface ChatConversationSummary {
  readonly consultationId: string;
  readonly createdAt: string;
  readonly title: string;
  readonly urgency: string;
  readonly isEmergency: boolean;
}

/** Usulan pengingat obat dari chat; belum tersimpan sampai pengguna memeriksanya di popup. */
export interface ChatReminderDraft {
  readonly name: string;
  readonly matchedName?: string;
  readonly bpomRef?: string;
  readonly times: readonly string[];
  readonly missing: readonly string[];
  readonly verified: boolean;
  /** Hari dari hari ini sampai pengingat mulai (besok = 1); tidak ada bila tidak disebut. */
  readonly startOffsetDays?: number;
  /** Lama pengingat dalam hari; tidak ada bila tidak disebut. */
  readonly durationDays?: number;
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
  readonly reminderDrafts?: readonly ChatReminderDraft[];
  readonly thinkingSteps?: readonly ChatThinkingStep[];
  readonly deepenRound?: number;
  readonly crisisDetected?: boolean;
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
    text: 'Halo! Saya Asisten Klinis BantuSehat berstandar KMK No. 1186/2022. Ceritakan keluhan atau gejala yang Anda alami, dan saya akan memandu wawancara klinis bertahap serta memberikan panduan awal yang aman.',
    timestamp: new Date(),
    urgency: 'unknown',
    isEmergency: false,
    isError: false,
    citations: [],
  };
}
