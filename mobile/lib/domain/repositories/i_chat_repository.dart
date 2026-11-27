import '../entities/chat_entity.dart';

abstract class IChatRepository {
  Future<ChatMessageEntity> sendClinicalMessage({
    required String message,
    String? consultationId,
    int? durationDays,
    int? painScale,
    Map<String, dynamic>? screeningContext,
  });

  Future<ChatConversationHistoryEntity?> loadLatestHistory();
}

abstract interface class IChatHistoryRepository {
  Future<List<ChatConversationSummaryEntity>> loadConversationList();
  Future<ChatConversationHistoryEntity?> loadConversation(String consultationId);
}
