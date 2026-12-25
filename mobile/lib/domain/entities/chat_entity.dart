import 'chat_suggested_action.dart';
import 'clinical_citation_entity.dart';
import 'chat_reminder_draft.dart';

export 'chat_suggested_action.dart';
export 'clinical_citation_entity.dart';

enum TriageUrgencyLevel {
  unknown,
  green,
  yellow,
  red;

  static TriageUrgencyLevel fromString(String val) {
    switch (val.toLowerCase()) {
      case 'unknown':
        return TriageUrgencyLevel.unknown;
      case 'red':
        return TriageUrgencyLevel.red;
      case 'yellow':
        return TriageUrgencyLevel.yellow;
      case 'green':
        return TriageUrgencyLevel.green;
      default:
        throw const FormatException('Tingkat urgensi chatbot tidak dikenal.');
    }
  }

  String get displayName {
    switch (this) {
      case TriageUrgencyLevel.unknown:
        return 'TINGKAT URGENSI BELUM DINILAI';
      case TriageUrgencyLevel.red:
        return 'DARURAT (KODE MERAH)';
      case TriageUrgencyLevel.yellow:
        return 'PERLU SEGERA (KODE KUNING)';
      case TriageUrgencyLevel.green:
        return 'STABIL (KODE HIJAU)';
    }
  }
}

class ChatThinkingStepEntity {
  final String id;
  final String label;
  final String status; // 'pending' | 'active' | 'done'
  final String? detail;

  const ChatThinkingStepEntity({
    required this.id,
    required this.label,
    required this.status,
    this.detail,
  });
}

class ChatFollowUpQuestionEntity {
  final String id;
  final String question;
  final List<String> options;
  final bool allowCustom;
  final String? customPlaceholder;
  final String inputType; // 'single' | 'multi' | 'scale' | 'duration' | 'text'

  const ChatFollowUpQuestionEntity({
    required this.id,
    required this.question,
    this.options = const [],
    this.allowCustom = true,
    this.customPlaceholder,
    this.inputType = 'single',
  });
}

class ChatClarificationAnswerEntity {
  final String questionId;
  final String? question;
  final String answer;

  const ChatClarificationAnswerEntity({
    required this.questionId,
    required this.answer,
    this.question,
  });

  Map<String, dynamic> toJson() => {
    'question_id': questionId,
    if (question != null && question!.isNotEmpty) 'question': question,
    'answer': answer,
  };
}

class ChatMessageEntity {
  final String id;
  final String? consultationId;
  final bool? conversationPersisted;
  final String sender; // 'user' | 'ai'
  final String text;
  final DateTime timestamp;
  final TriageUrgencyLevel urgency;
  final bool isEmergency;
  final bool crisisDetected;
  final bool isError;
  final String? emergencyInstruction;
  final List<ClinicalCitationEntity> citations;
  final List<ChatSuggestedAction> suggestedActions;
  final List<ChatReminderDraft> reminderDrafts;
  final List<ChatFollowUpQuestionEntity> followUpQuestions;
  final List<ChatThinkingStepEntity> thinkingSteps;
  final int deepenRound;

  const ChatMessageEntity({
    required this.id,
    this.consultationId,
    this.conversationPersisted,
    required this.sender,
    required this.text,
    required this.timestamp,
    this.urgency = TriageUrgencyLevel.unknown,
    this.isEmergency = false,
    this.crisisDetected = false,
    this.isError = false,
    this.emergencyInstruction,
    this.citations = const [],
    this.suggestedActions = const [],
    this.reminderDrafts = const [],
    this.followUpQuestions = const [],
    this.thinkingSteps = const [],
    this.deepenRound = 0,
  });

  bool get isAi => sender == 'ai';
}

class ChatConversationHistoryEntity {
  final String consultationId;
  final List<ChatMessageEntity> messages;
  final TriageUrgencyLevel urgency;
  final bool isEmergency;
  final String? emergencyInstruction;

  const ChatConversationHistoryEntity({
    required this.consultationId,
    required this.messages,
    this.urgency = TriageUrgencyLevel.unknown,
    this.isEmergency = false,
    this.emergencyInstruction,
  });
}

class ChatConversationSummaryEntity {
  final String consultationId;
  final String createdAt;
  final String title;
  final String urgency;
  final bool isEmergency;

  const ChatConversationSummaryEntity({
    required this.consultationId,
    required this.createdAt,
    required this.title,
    required this.urgency,
    this.isEmergency = false,
  });

  /// Bentuk JSON sama dengan item `conversations` dari `/triage/chat/history`.
  Map<String, dynamic> toJson() => {
    'consultation_id': consultationId,
    'created_at': createdAt,
    'title': title,
    'urgency': urgency,
    'is_emergency': isEmergency,
  };
}
