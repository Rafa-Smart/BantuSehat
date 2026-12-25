import '../../domain/entities/chat_entity.dart';
import 'chat_follow_up_mapper.dart';
import 'chat_reminder_draft_mapper.dart';
import 'chat_suggested_action_mapper.dart';
import 'chat_thinking_step_mapper.dart';
import 'clinical_citation_mapper.dart';
import 'js_coercion.dart';

const _invalidResponse = 'Respons chatbot tidak lengkap atau tidak valid.';

String? _trimmedOrNull(Object? value) =>
    value is String && value.trim().isNotEmpty ? value.trim() : null;

/// Port 1:1 `parseClinicalChatResponse` web (`domain/chat/chat-mappers.ts`):
/// validasi, pemangkasan, dan konsistensi triase identik; dikunci kontrak
/// `contracts/parity/chat_response`.
ChatMessageEntity mapClinicalChatResponse(
  Map<String, dynamic> res, {
  DateTime? receivedAt,
}) {
  final rawCitations = res['citations'];
  if (rawCitations is! List) {
    throw const FormatException('Daftar sitasi chatbot tidak valid.');
  }
  final citations = rawCitations
      .map(mapClinicalCitation)
      .toList(growable: false);

  final reply = res['reply'];
  final rawUrgency = res['urgency'];
  final isEmergency = res['is_emergency'];
  final consultationId = res['consultation_id'];
  final persisted = res['conversation_persisted'];
  final emergencyInstruction = res['emergency_instruction'];
  if (reply is! String ||
      reply.trim().isEmpty ||
      rawUrgency is! String ||
      isEmergency is! bool ||
      persisted is! bool ||
      (consultationId != null &&
          (consultationId is! String || consultationId.trim().isEmpty)) ||
      (emergencyInstruction != null && emergencyInstruction is! String)) {
    throw const FormatException(_invalidResponse);
  }

  final urgency = TriageUrgencyLevel.fromString(rawUrgency);
  final instruction = _trimmedOrNull(emergencyInstruction);
  final id = _trimmedOrNull(consultationId);
  if ((urgency == TriageUrgencyLevel.red) != isEmergency ||
      (isEmergency && instruction == null) ||
      (persisted && id == null)) {
    throw const FormatException('Status triase chatbot tidak konsisten.');
  }

  final rawDeepen = res['deepen_round'];
  final timestamp = receivedAt ?? DateTime.now();
  return ChatMessageEntity(
    id: timestamp.millisecondsSinceEpoch.toString(),
    consultationId: id,
    conversationPersisted: persisted,
    sender: 'ai',
    text: reply.trim(),
    timestamp: timestamp,
    urgency: urgency,
    isEmergency: isEmergency,
    crisisDetected: jsTruthy(res['crisis_detected']),
    emergencyInstruction: instruction,
    citations: citations,
    suggestedActions: mapChatSuggestedActions(res['suggested_actions']),
    reminderDrafts: mapChatReminderDrafts(res['reminder_drafts']),
    followUpQuestions: mapFollowUpQuestions(res['follow_up_questions']),
    thinkingSteps: mapThinkingSteps(res['thinking_steps']),
    deepenRound: rawDeepen is num && rawDeepen == rawDeepen.roundToDouble()
        ? rawDeepen.toInt()
        : 0,
  );
}
