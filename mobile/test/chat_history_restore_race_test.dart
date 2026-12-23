import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';
import 'package:healty_mobile/domain/repositories/i_chat_repository.dart';
import 'package:healty_mobile/domain/usecases/conduct_clinical_chat_usecase.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';
import 'package:healty_mobile/domain/entities/soap_save_entities.dart';

class _UnusedChatRepository implements IChatRepository {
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
  }) => throw UnimplementedError();

  @override
  Future<ChatConversationHistoryEntity?> loadLatestHistory() =>
      throw UnimplementedError();
}

class _ControlledChatUseCase extends ConductClinicalChatUseCase {
  _ControlledChatUseCase() : super(_UnusedChatRepository());

  final history = Completer<ChatConversationHistoryEntity?>();
  final executedConsultationIds = <String?>[];

  @override
  Future<ChatConversationHistoryEntity?> loadLatestHistory() => history.future;

  @override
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
    executedConsultationIds.add(consultationId);
    return ChatMessageEntity(
      id: 'assistant-reply',
      consultationId: consultationId,
      sender: 'ai',
      text: 'Balasan aman',
      timestamp: DateTime.utc(2026, 1, 1),
    );
  }
}

void main() {
  test(
    'chat waits for history restore before sending into the consultation',
    () async {
      final useCase = _ControlledChatUseCase();
      final state = HealtyAppState(chatUseCase: useCase);
      addTearDown(state.dispose);

      final restore = state.restoreLatestChatHistory();
      expect(state.isLoadingChatHistory, isTrue);
      await state.sendChatMessage('Keluhan baru');
      expect(useCase.executedConsultationIds, isEmpty);
      expect(
        state.chatMessages.where((message) => message.sender == 'user'),
        isEmpty,
      );

      useCase.history.complete(
        ChatConversationHistoryEntity(
          consultationId: 'consultation-restored',
          isEmergency: true,
          emergencyInstruction: 'Hubungi 119',
          messages: [
            ChatMessageEntity(
              id: 'prior-user',
              sender: 'user',
              text: 'Keluhan sebelumnya',
              timestamp: DateTime.utc(2025, 12, 31),
            ),
          ],
        ),
      );
      await restore;
      expect(state.chatSessionIsEmergency, isTrue);
      expect(state.chatEmergencyInstruction, 'Hubungi 119');

      await state.sendChatMessage('Keluhan baru');
      expect(useCase.executedConsultationIds, ['consultation-restored']);
      expect(state.chatMessages.map((message) => message.text), [
        'Keluhan sebelumnya',
        'Keluhan baru',
        'Balasan aman',
      ]);
    },
  );
}
