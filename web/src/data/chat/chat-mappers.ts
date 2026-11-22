import {
  type ChatConversationHistory,
  type ChatMessage,
  type ClinicalCitation,
  parseTriageUrgencyLevel,
} from '@/domain/entities/chat';

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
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
    pageNumber < 0 ||
    typeof sourceUrl !== 'string' ||
    sourceUrl.trim().length === 0
  ) {
    throw new Error('Format rujukan klinis tidak valid.');
  }

  return {
    sourceTitle: sourceTitle.trim(),
    sourceChapter: sourceChapter.trim(),
    pageNumber,
    sourceUrl: sourceUrl.trim(),
  };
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
  const reply = res.reply;
  const rawUrgency = res.urgency;
  const isEmergency = res.is_emergency;
  const consultationId = res.consultation_id;
  const conversationPersisted = res.conversation_persisted;
  const emergencyInstruction = res.emergency_instruction;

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
