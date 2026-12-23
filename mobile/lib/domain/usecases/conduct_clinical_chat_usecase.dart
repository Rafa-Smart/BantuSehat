import '../entities/chat_entity.dart';
import '../repositories/i_chat_repository.dart';
import '../entities/soap_save_entities.dart';

class ConductClinicalChatUseCase {
  final IChatRepository _repository;

  ConductClinicalChatUseCase(this._repository);

  Future<ChatConversationHistoryEntity?> loadLatestHistory() =>
      _repository.loadLatestHistory();
  Future<List<ChatConversationSummaryEntity>> loadConversationList() =>
      _repository is IChatHistoryRepository
      ? (_repository as IChatHistoryRepository).loadConversationList()
      : Future.value(const <ChatConversationSummaryEntity>[]);
  Future<ChatConversationHistoryEntity?> loadConversation(String id) =>
      _repository is IChatHistoryRepository
      ? (_repository as IChatHistoryRepository).loadConversation(id)
      : Future.value(null);

  Future<ChatMessageEntity> execute({
    required String message,
    String? consultationId,
    int? durationDays,
    int? painScale,
    Map<String, dynamic>? screeningContext,
    String? soapRecordId,
    List<String> soapGroupIds = const [],
    List<String> soapRecordIds = const [],
    SoapSources? resultSources,
    String mode = 'standard',
    int deepenRound = 0,
    List<ChatClarificationAnswerEntity> clarificationAnswers = const [],
    bool includeProfile = false,
    void Function(ChatThinkingStepEntity step)? onThinkingStep,
  }) async {
    final trimmed = message.trim();
    if (trimmed.isEmpty) {
      throw ArgumentError('Pesan klinis tidak boleh kosong');
    }

    // Fat usecase rules: sanitasi parameter pain scale (0-10) dan duration days
    final sanitizedPain = painScale?.clamp(0, 10);
    final sanitizedDuration = durationDays?.clamp(0, 365);

    return await _repository.sendClinicalMessage(
      message: trimmed,
      consultationId: consultationId,
      durationDays: sanitizedDuration,
      painScale: sanitizedPain,
      screeningContext: screeningContext,
      soapRecordId: soapRecordId,
      soapGroupIds: soapGroupIds,
      soapRecordIds: soapRecordIds,
      resultSources: resultSources,
      mode: mode,
      deepenRound: deepenRound,
      clarificationAnswers: clarificationAnswers,
      includeProfile: includeProfile,
      onThinkingStep: onThinkingStep,
    );
  }
}
