import '../../domain/entities/chat_entity.dart';
import 'chat_follow_up_mapper.dart';
import 'chat_reminder_draft_mapper.dart';
import 'chat_suggested_action_mapper.dart';
import 'clinical_citation_mapper.dart';

/// Port 1:1 `parseClinicalChatHistoryResponse` web; dikunci kontrak
/// `contracts/parity/chat_history`. Pesan AI membawa tindakan, pertanyaan
/// lanjutan, dan draf pengingat agar percakapan lama tampil sama seperti web.
ChatConversationHistoryEntity? mapClinicalChatHistory(
  Map<String, dynamic> response,
) {
  final consultationId = response['consultation_id'];
  final rawMessages = response['messages'];
  if (consultationId == null && rawMessages is List && rawMessages.isEmpty) {
    return null;
  }
  if (consultationId is! String ||
      consultationId.trim().isEmpty ||
      rawMessages is! List) {
    throw const FormatException('Respons riwayat chat tidak valid.');
  }
  final rawUrgency = response['urgency'];
  final isEmergency = response['is_emergency'];
  final emergencyInstruction = response['emergency_instruction'];
  if (rawUrgency is! String ||
      isEmergency is! bool ||
      (emergencyInstruction != null && emergencyInstruction is! String)) {
    throw const FormatException('Status triase pada riwayat tidak valid.');
  }
  final urgency = TriageUrgencyLevel.fromString(rawUrgency);
  final instruction =
      emergencyInstruction is String && emergencyInstruction.trim().isNotEmpty
      ? emergencyInstruction.trim()
      : null;
  if ((urgency == TriageUrgencyLevel.red) != isEmergency ||
      (isEmergency && instruction == null)) {
    throw const FormatException('Status darurat pada riwayat tidak konsisten.');
  }
  final id = consultationId.trim();
  return ChatConversationHistoryEntity(
    consultationId: id,
    messages: [for (final raw in rawMessages) _mapHistoryMessage(raw, id)],
    urgency: urgency,
    isEmergency: isEmergency,
    emergencyInstruction: instruction,
  );
}

ChatMessageEntity _mapHistoryMessage(Object? raw, String consultationId) {
  if (raw is! Map) {
    throw const FormatException('Pesan pada riwayat chat tidak valid.');
  }
  final id = raw['id'];
  final sender = raw['sender'];
  final text = raw['message_text'];
  final createdAt = raw['created_at'];
  final rawCitations = raw['citations'];
  final timestamp = createdAt is String ? DateTime.tryParse(createdAt) : null;
  if (id is! String ||
      id.trim().isEmpty ||
      (sender != 'user' && sender != 'ai') ||
      text is! String ||
      text.trim().isEmpty ||
      timestamp == null ||
      rawCitations is! List) {
    throw const FormatException('Isi riwayat chat tidak lengkap.');
  }
  final isAi = sender == 'ai';
  final rawDeepen = raw['deepen_round'];
  return ChatMessageEntity(
    id: id.trim(),
    consultationId: consultationId,
    conversationPersisted: true,
    sender: sender as String,
    text: text.trim(),
    timestamp: timestamp,
    citations: rawCitations.map(mapClinicalCitation).toList(growable: false),
    suggestedActions: isAi
        ? mapChatSuggestedActions(raw['suggested_actions'])
        : const [],
    reminderDrafts: isAi
        ? mapChatReminderDrafts(raw['reminder_drafts'])
        : const [],
    followUpQuestions: isAi
        ? mapFollowUpQuestions(raw['follow_up_questions'])
        : const [],
    deepenRound: rawDeepen is num && rawDeepen == rawDeepen.roundToDouble()
        ? rawDeepen.toInt()
        : 0,
  );
}
