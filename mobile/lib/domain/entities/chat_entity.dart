enum TriageUrgencyLevel {
  green,
  yellow,
  red;

  static TriageUrgencyLevel fromString(String val) {
    switch (val.toLowerCase()) {
      case 'red':
        return TriageUrgencyLevel.red;
      case 'yellow':
        return TriageUrgencyLevel.yellow;
      default:
        return TriageUrgencyLevel.green;
    }
  }

  String get displayName {
    switch (this) {
      case TriageUrgencyLevel.red:
        return 'KODE MERAH (DARURAT)';
      case TriageUrgencyLevel.yellow:
        return 'KODE KUNING (URGENT)';
      case TriageUrgencyLevel.green:
        return 'KODE HIJAU (STABIL)';
    }
  }
}

class ClinicalCitationEntity {
  final String sourceTitle;
  final String sourceChapter;
  final int pageNumber;
  final String sourceUrl;

  const ClinicalCitationEntity({
    required this.sourceTitle,
    required this.sourceChapter,
    required this.pageNumber,
    required this.sourceUrl,
  });

  String get formatted {
    return '$sourceTitle ($sourceChapter, Hal. $pageNumber)';
  }
}

class ChatMessageEntity {
  final String id;
  final String sender; // 'user' | 'ai'
  final String text;
  final DateTime timestamp;
  final TriageUrgencyLevel urgency;
  final bool isEmergency;
  final String? emergencyInstruction;
  final List<ClinicalCitationEntity> citations;

  const ChatMessageEntity({
    required this.id,
    required this.sender,
    required this.text,
    required this.timestamp,
    this.urgency = TriageUrgencyLevel.green,
    this.isEmergency = false,
    this.emergencyInstruction,
    this.citations = const [],
  });

  bool get isAi => sender == 'ai';
}
