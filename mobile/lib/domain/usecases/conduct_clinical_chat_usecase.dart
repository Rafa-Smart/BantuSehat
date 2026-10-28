import '../entities/chat_entity.dart';
import '../repositories/i_chat_repository.dart';

class ConductClinicalChatUseCase {
  final IChatRepository _repository;

  ConductClinicalChatUseCase(this._repository);

  Future<ChatMessageEntity> execute({
    required String message,
    String? consultationId,
    String userId = 'guest-patient-01',
    int durationDays = 1,
    int painScale = 0,
  }) async {
    final trimmed = message.trim();
    if (trimmed.isEmpty) {
      throw ArgumentError('Pesan klinis tidak boleh kosong');
    }

    // Fat usecase rules: sanitasi parameter pain scale (0-10) dan duration days
    final sanitizedPain = painScale.clamp(0, 10);
    final sanitizedDuration = durationDays < 1 ? 1 : durationDays;

    return await _repository.sendClinicalMessage(
      message: trimmed,
      consultationId: consultationId,
      userId: userId,
      durationDays: sanitizedDuration,
      painScale: sanitizedPain,
    );
  }
}
