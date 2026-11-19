import '../entities/chat_entity.dart';

abstract class IChatRepository {
  Future<ChatMessageEntity> sendClinicalMessage({
    required String message,
    String? consultationId,
    int? durationDays,
    int? painScale,
  });

  Future<ChatConversationHistoryEntity?> loadLatestHistory();
}
