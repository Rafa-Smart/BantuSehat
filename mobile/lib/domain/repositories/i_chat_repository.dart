import '../entities/chat_entity.dart';

abstract class IChatRepository {
  Future<ChatMessageEntity> sendClinicalMessage({
    required String message,
    String? consultationId,
    String userId = 'guest-patient-01',
    int durationDays = 1,
    int painScale = 0,
  });
}
