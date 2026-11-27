import 'clinical_citation_entity.dart';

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
        return 'TRIASE BELUM DINILAI';
      case TriageUrgencyLevel.red:
        return 'KODE MERAH (DARURAT)';
      case TriageUrgencyLevel.yellow:
        return 'KODE KUNING (URGENT)';
      case TriageUrgencyLevel.green:
        return 'KODE HIJAU (STABIL)';
    }
  }
}

class SuggestedActionEntity {
  final String id;
  final String label;
  final String target; // 'scanner' | 'radar' | 'sos' | 'soap' | 'reminders'
  final String? tab; // 'lab' | 'derma' | 'wound'
  final String? prompt;
  final String? description;

  const SuggestedActionEntity({
    required this.id,
    required this.label,
    required this.target,
    this.tab,
    this.prompt,
    this.description,
  });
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
  final bool isError;
  final String? emergencyInstruction;
  final List<ClinicalCitationEntity> citations;
  final List<SuggestedActionEntity> suggestedActions;

  const ChatMessageEntity({
    required this.id,
    this.consultationId,
    this.conversationPersisted,
    required this.sender,
    required this.text,
    required this.timestamp,
    this.urgency = TriageUrgencyLevel.unknown,
    this.isEmergency = false,
    this.isError = false,
    this.emergencyInstruction,
    this.citations = const [],
    this.suggestedActions = const [],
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

  const ChatConversationSummaryEntity({
    required this.consultationId,
    required this.createdAt,
    required this.title,
    required this.urgency,
  });
}
