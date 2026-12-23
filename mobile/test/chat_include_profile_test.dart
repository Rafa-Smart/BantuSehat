import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';
import 'package:healty_mobile/domain/repositories/i_chat_repository.dart';
import 'package:healty_mobile/domain/usecases/conduct_clinical_chat_usecase.dart';
import 'package:healty_mobile/domain/entities/soap_save_entities.dart';

class _RecordingChatRepository implements IChatRepository {
  bool? lastIncludeProfile;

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
    lastIncludeProfile = includeProfile;
    return ChatMessageEntity(
      id: 'ai-1',
      sender: 'ai',
      text: 'ok',
      timestamp: DateTime(2026, 1, 1),
      urgency: TriageUrgencyLevel.green,
    );
  }

  @override
  Future<ChatConversationHistoryEntity?> loadLatestHistory() async => null;
}

void main() {
  test(
    'profile opt-in is forwarded to the repository and defaults to off',
    () async {
      final repo = _RecordingChatRepository();
      final useCase = ConductClinicalChatUseCase(repo);

      await useCase.execute(message: 'Saya demam');
      expect(repo.lastIncludeProfile, isFalse);

      await useCase.execute(message: 'Saya demam', includeProfile: true);
      expect(repo.lastIncludeProfile, isTrue);
    },
  );
}
