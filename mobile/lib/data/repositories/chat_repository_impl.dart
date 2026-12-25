import '../../domain/entities/chat_entity.dart';
import '../../domain/repositories/i_chat_repository.dart';
import '../../domain/repositories/i_chat_repository.dart' as chat_contract;
import '../mappers/chat_conversation_list_mapper.dart';
import '../mappers/chat_thinking_step_mapper.dart';
import '../mappers/clinical_chat_history_mapper.dart';
import '../mappers/clinical_chat_response_mapper.dart';
import '../datasources/medical_remote_datasource.dart';
import '../../domain/entities/soap_save_entities.dart';

class ChatRepositoryImpl
    implements IChatRepository, chat_contract.IChatHistoryRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  ChatRepositoryImpl(this._remoteDataSource);

  @override
  Future<ChatConversationHistoryEntity?> loadLatestHistory() async {
    final response = await _remoteDataSource.getLatestChatHistory();
    return parseClinicalChatHistoryResponse(response);
  }

  @override
  Future<List<ChatConversationSummaryEntity>> loadConversationList() async {
    final response = await _remoteDataSource.getChatHistoryList();
    return mapChatConversationList(response);
  }

  @override
  Future<ChatConversationHistoryEntity?> loadConversation(
    String consultationId,
  ) async {
    final response = await _remoteDataSource.getChatHistory(consultationId);
    return parseClinicalChatHistoryResponse(response);
  }

  static ChatConversationHistoryEntity? parseClinicalChatHistoryResponse(
    Map<String, dynamic> response,
  ) => mapClinicalChatHistory(response);

  @override
  Future<ChatMessageEntity> sendClinicalMessage({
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
    final serializedClarifications = clarificationAnswers
        .map((item) => item.toJson())
        .toList(growable: false);

    final res = onThinkingStep != null
        ? await _remoteDataSource.postChatMessageStream(
            message: message,
            consultationId: consultationId,
            durationDays: durationDays,
            painScale: painScale,
            screeningContext: screeningContext,
            soapRecordId: soapRecordId,
            soapGroupIds: soapGroupIds,
            soapRecordIds: soapRecordIds,
            resultSources: resultSources,
            mode: mode,
            deepenRound: deepenRound,
            clarificationAnswers: serializedClarifications,
            includeProfile: includeProfile,
            onStep: (rawStep) {
              final parsed = mapThinkingStep(rawStep);
              if (parsed != null) onThinkingStep(parsed);
            },
          )
        : await _remoteDataSource.postChatMessage(
            message: message,
            consultationId: consultationId,
            durationDays: durationDays,
            painScale: painScale,
            screeningContext: screeningContext,
            soapRecordId: soapRecordId,
            soapGroupIds: soapGroupIds,
            soapRecordIds: soapRecordIds,
            resultSources: resultSources,
            mode: mode,
            deepenRound: deepenRound,
            clarificationAnswers: serializedClarifications,
            includeProfile: includeProfile,
          );

    return parseClinicalChatResponse(res);
  }

  /// Dipertahankan untuk pemanggil lama; logika ada di mapper bersama kontrak paritas.
  static ChatMessageEntity parseClinicalChatResponse(
    Map<String, dynamic> res, {
    DateTime? receivedAt,
  }) => mapClinicalChatResponse(res, receivedAt: receivedAt);
}
