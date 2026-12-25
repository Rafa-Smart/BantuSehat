import { isAllowedCitationUrl } from './citation-policy';
import {
  type ChatConversationHistory,
  type ChatConversationSummary,
  type ChatFollowUpInputType,
  type ChatFollowUpQuestion,
  type ChatMessage,
  type ChatSuggestedAction,
  type ChatSuggestedActionKind,
  type ChatSuggestedActionTone,
  type ChatThinkingStep,
  type ClinicalCitation,
  parseTriageUrgencyLevel,
} from '@/domain/entities/chat';
import { mapChatReminderDrafts } from './chat-reminder-draft-mapper';
import { mapThinkingStep } from './chat-thinking-step-mapper';

export { mapThinkingStep };

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

const ALLOWED_ACTION_KINDS = new Set<ChatSuggestedActionKind>([
  'quick_reply',
  'navigate',
  'open_parameters',
  'emergency_call',
]);

const ALLOWED_ACTION_TONES = new Set<ChatSuggestedActionTone>([
  'primary',
  'secondary',
  'danger',
]);

const ALLOWED_INPUT_TYPES = new Set<ChatFollowUpInputType>([
  'single',
  'multi',
  'scale',
  'duration',
  'text',
]);

function isSafeActionHref(href: string): boolean {
  return href.startsWith('/app/') || href === 'tel:119';
}

export function mapChatSuggestedAction(raw: unknown): ChatSuggestedAction | null {
  if (!isRecord(raw)) return null;
  const {
    id,
    label,
    kind,
    tone,
    reply_text,
    patch_pain_scale,
    patch_duration_days,
    href,
    deepen_round,
  } = raw;

  if (
    typeof id !== 'string' ||
    id.trim().length === 0 ||
    typeof label !== 'string' ||
    label.trim().length === 0 ||
    typeof kind !== 'string' ||
    !ALLOWED_ACTION_KINDS.has(kind as ChatSuggestedActionKind)
  ) {
    return null;
  }

  const parsedTone: ChatSuggestedActionTone =
    typeof tone === 'string' && ALLOWED_ACTION_TONES.has(tone as ChatSuggestedActionTone)
      ? (tone as ChatSuggestedActionTone)
      : 'secondary';

  const safeHref =
    typeof href === 'string' && isSafeActionHref(href.trim()) ? href.trim() : undefined;

  if ((kind === 'navigate' || kind === 'emergency_call') && !safeHref) {
    return null;
  }

  return {
    id: id.trim(),
    label: label.trim(),
    kind: kind as ChatSuggestedActionKind,
    tone: parsedTone,
    replyText:
      typeof reply_text === 'string' && reply_text.trim().length > 0
        ? reply_text.trim()
        : undefined,
    patchPainScale:
      typeof patch_pain_scale === 'number' && Number.isInteger(patch_pain_scale)
        ? patch_pain_scale
        : undefined,
    patchDurationDays:
      typeof patch_duration_days === 'number' && Number.isInteger(patch_duration_days)
        ? patch_duration_days
        : undefined,
    href: safeHref,
    deepenRound:
      typeof deepen_round === 'number' && Number.isInteger(deepen_round) && deepen_round > 0
        ? deepen_round
        : undefined,
  };
}

export function mapClinicalCitation(raw: unknown): ClinicalCitation {
  if (!isRecord(raw)) {
    throw new Error('Format rujukan klinis tidak valid.');
  }

  const sourceTitle = raw.source_title;
  const sourceChapter = raw.source_chapter;
  const pageNumber = raw.page_number;
  const sourceUrl = raw.source_url;

  if (
    typeof sourceTitle !== 'string' ||
    sourceTitle.trim().length === 0 ||
    typeof sourceChapter !== 'string' ||
    typeof pageNumber !== 'number' ||
    !Number.isInteger(pageNumber) ||
    pageNumber < 1 ||
    typeof sourceUrl !== 'string' ||
    sourceUrl.trim().length === 0
  ) {
    throw new Error('Format rujukan klinis tidak valid.');
  }
  if (!isAllowedCitationUrl(sourceUrl.trim())) {
    throw new Error('Sumber sitasi bukan domain resmi yang diizinkan.');
  }

  return {
    sourceTitle: sourceTitle.trim(),
    sourceChapter: sourceChapter.trim(),
    pageNumber,
    sourceUrl: sourceUrl.trim(),
  };
}

export function mapFollowUpQuestion(raw: unknown): ChatFollowUpQuestion | null {
  if (!isRecord(raw)) return null;
  const { id, question, options, allow_custom, custom_placeholder, input_type } = raw;

  if (
    typeof id !== 'string' ||
    id.trim().length === 0 ||
    typeof question !== 'string' ||
    question.trim().length === 0
  ) {
    return null;
  }

  const normalizedOptions = Array.isArray(options)
    ? options
        .map((opt) => (typeof opt === 'string' || typeof opt === 'number' ? String(opt).trim() : ''))
        .filter((opt) => opt.length > 0)
        .slice(0, 4)
    : [];

  const parsedInputType: ChatFollowUpInputType =
    typeof input_type === 'string' && ALLOWED_INPUT_TYPES.has(input_type as ChatFollowUpInputType)
      ? (input_type as ChatFollowUpInputType)
      : 'single';

  return {
    id: id.trim(),
    question: question.trim(),
    options: normalizedOptions,
    allowCustom: typeof allow_custom === 'boolean' ? allow_custom : true,
    customPlaceholder:
      typeof custom_placeholder === 'string' && custom_placeholder.trim().length > 0
        ? custom_placeholder.trim()
        : undefined,
    inputType: parsedInputType,
  };
}

export function parseChatConversationListResponse(res: unknown): ChatConversationSummary[] {
  if (!isRecord(res) || !Array.isArray(res.conversations)) {
    throw new Error('Format riwayat percakapan tidak valid.');
  }
  return res.conversations
    .filter((item): item is Record<string, unknown> => isRecord(item))
    .map((item) => ({
      consultationId: String(item.consultation_id ?? ''),
      createdAt: String(item.created_at ?? ''),
      title: String(item.title ?? 'Konsultasi Klinis'),
      urgency: String(item.urgency ?? 'unknown'),
      isEmergency: Boolean(item.is_emergency),
    }))
    .filter((item) => item.consultationId.length > 0);
}

export function parseClinicalChatResponse(res: unknown, receivedAt?: Date): ChatMessage {
  if (!isRecord(res)) {
    throw new Error('Respons chatbot tidak lengkap atau tidak valid.');
  }

  const rawCitations = res.citations;
  if (!Array.isArray(rawCitations)) {
    throw new Error('Daftar sitasi chatbot tidak valid.');
  }

  const citations = rawCitations.map(mapClinicalCitation);
  const rawSuggestedActions = Array.isArray(res.suggested_actions) ? res.suggested_actions : [];
  const suggestedActions = rawSuggestedActions
    .map(mapChatSuggestedAction)
    .filter((action): action is ChatSuggestedAction => action !== null);
  const rawFollowUpQuestions = Array.isArray(res.follow_up_questions) ? res.follow_up_questions : [];
  const followUpQuestions = rawFollowUpQuestions
    .map(mapFollowUpQuestion)
    .filter((q): q is ChatFollowUpQuestion => q !== null);
  const reminderDrafts = mapChatReminderDrafts(res.reminder_drafts);
  const rawThinkingSteps = Array.isArray(res.thinking_steps) ? res.thinking_steps : [];
  const thinkingSteps = rawThinkingSteps
    .map(mapThinkingStep)
    .filter((s): s is ChatThinkingStep => s !== null);
  const reply = res.reply;
  const rawUrgency = res.urgency;
  const isEmergency = res.is_emergency;
  const consultationId = res.consultation_id;
  const conversationPersisted = res.conversation_persisted;
  const emergencyInstruction = res.emergency_instruction;
  const deepenRound =
    typeof res.deepen_round === 'number' && Number.isInteger(res.deepen_round)
      ? res.deepen_round
      : 0;

  if (
    typeof reply !== 'string' ||
    reply.trim().length === 0 ||
    typeof rawUrgency !== 'string' ||
    typeof isEmergency !== 'boolean' ||
    typeof conversationPersisted !== 'boolean' ||
    (consultationId !== null &&
      consultationId !== undefined &&
      (typeof consultationId !== 'string' || consultationId.trim().length === 0)) ||
    (emergencyInstruction !== null &&
      emergencyInstruction !== undefined &&
      typeof emergencyInstruction !== 'string')
  ) {
    throw new Error('Respons chatbot tidak lengkap atau tidak valid.');
  }

  const urgency = parseTriageUrgencyLevel(rawUrgency);

  if (
    (urgency === 'red') !== isEmergency ||
    (isEmergency &&
      (typeof emergencyInstruction !== 'string' || emergencyInstruction.trim().length === 0)) ||
    (conversationPersisted && (typeof consultationId !== 'string' || consultationId.trim().length === 0))
  ) {
    throw new Error('Status triase chatbot tidak konsisten.');
  }

  const timestamp = receivedAt ?? new Date();

  return {
    id: timestamp.getTime().toString(),
    consultationId: typeof consultationId === 'string' ? consultationId.trim() : undefined,
    conversationPersisted,
    sender: 'ai',
    text: reply.trim(),
    timestamp,
    urgency,
    isEmergency,
    isError: false,
    emergencyInstruction:
      typeof emergencyInstruction === 'string' && emergencyInstruction.trim().length > 0
        ? emergencyInstruction.trim()
        : undefined,
    citations,
    suggestedActions,
    followUpQuestions,
    reminderDrafts: reminderDrafts.length > 0 ? reminderDrafts : undefined,
    thinkingSteps: thinkingSteps.length > 0 ? thinkingSteps : undefined,
    deepenRound,
    crisisDetected: Boolean(res.crisis_detected),
  };
}

export function parseClinicalChatHistoryResponse(response: unknown): ChatConversationHistory | null {
  if (!isRecord(response)) {
    throw new Error('Respons riwayat chat tidak valid.');
  }

  const consultationId = response.consultation_id;
  const rawMessages = response.messages;

  if (consultationId === null && Array.isArray(rawMessages) && rawMessages.length === 0) {
    return null;
  }

  if (
    typeof consultationId !== 'string' ||
    consultationId.trim().length === 0 ||
    !Array.isArray(rawMessages)
  ) {
    throw new Error('Respons riwayat chat tidak valid.');
  }

  const rawUrgency = response.urgency;
  const isEmergency = response.is_emergency;
  const emergencyInstruction = response.emergency_instruction;

  if (
    typeof rawUrgency !== 'string' ||
    typeof isEmergency !== 'boolean' ||
    (emergencyInstruction !== null &&
      emergencyInstruction !== undefined &&
      typeof emergencyInstruction !== 'string')
  ) {
    throw new Error('Status triase pada riwayat tidak valid.');
  }

  const urgency = parseTriageUrgencyLevel(rawUrgency);

  if (
    (urgency === 'red') !== isEmergency ||
    (isEmergency &&
      (typeof emergencyInstruction !== 'string' || emergencyInstruction.trim().length === 0))
  ) {
    throw new Error('Status darurat pada riwayat tidak konsisten.');
  }

  const messages: ChatMessage[] = [];

  for (const raw of rawMessages) {
    if (!isRecord(raw)) {
      throw new Error('Pesan pada riwayat chat tidak valid.');
    }

    const id = raw.id;
    const sender = raw.sender;
    const text = raw.message_text;
    const rawTimestamp = raw.created_at;
    const rawCitations = raw.citations;
    const suggestedActions = Array.isArray(raw.suggested_actions)
      ? raw.suggested_actions.map(mapChatSuggestedAction).filter((item): item is ChatSuggestedAction => item !== null)
      : [];
    const followUpQuestions = Array.isArray(raw.follow_up_questions)
      ? raw.follow_up_questions.map(mapFollowUpQuestion).filter((item): item is ChatFollowUpQuestion => item !== null)
      : [];

    const parsedTimestamp =
      typeof rawTimestamp === 'string' ? new Date(rawTimestamp) : null;

    if (
      typeof id !== 'string' ||
      id.trim().length === 0 ||
      (sender !== 'user' && sender !== 'ai') ||
      typeof text !== 'string' ||
      text.trim().length === 0 ||
      parsedTimestamp === null ||
      Number.isNaN(parsedTimestamp.getTime()) ||
      !Array.isArray(rawCitations)
    ) {
      throw new Error('Isi riwayat chat tidak lengkap.');
    }

    const citations = rawCitations.map(mapClinicalCitation);

    messages.push({
      id: id.trim(),
      consultationId: consultationId.trim(),
      conversationPersisted: true,
      sender,
      text: text.trim(),
      timestamp: parsedTimestamp,
      urgency: 'unknown',
      isEmergency: false,
      citations,
      suggestedActions: sender === 'ai' ? suggestedActions : [],
      reminderDrafts: sender === 'ai' ? mapChatReminderDrafts(raw.reminder_drafts) : [],
      followUpQuestions: sender === 'ai' ? followUpQuestions : [],
      deepenRound: typeof raw.deepen_round === 'number' && Number.isInteger(raw.deepen_round)
        ? raw.deepen_round : 0,
    });
  }

  return {
    consultationId: consultationId.trim(),
    messages,
    urgency,
    isEmergency,
    emergencyInstruction:
      typeof emergencyInstruction === 'string' && emergencyInstruction.trim().length > 0
        ? emergencyInstruction.trim()
        : undefined,
  };
}
