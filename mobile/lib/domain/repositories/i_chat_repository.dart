import '../entities/chat_entity.dart';

abstract class IChatRepository {
  Future<ChatMessageEntity> sendClinicalMessage({
    required String message,
    String? consultationId,
    int? durationDays,
    int? painScale,
    Map<String, dynamic>? screeningContext,
    String? soapRecordId,
    String mode = 'standard',
    int deepenRound = 0,
    List<ChatClarificationAnswerEntity> clarificationAnswers = const [],
    bool includeProfile = false,
    void Function(ChatThinkingStepEntity step)? onThinkingStep,
  });

  Future<ChatConversationHistoryEntity?> loadLatestHistory();
}

abstract interface class IChatHistoryRepository {
  Future<List<ChatConversationSummaryEntity>> loadConversationList();
  Future<ChatConversationHistoryEntity?> loadConversation(
    String consultationId,
  );
}
