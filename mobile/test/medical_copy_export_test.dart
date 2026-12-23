import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';
import 'package:healty_mobile/domain/entities/screening_entities.dart';
import 'package:healty_mobile/domain/repositories/i_chat_repository.dart';
import 'package:healty_mobile/domain/repositories/i_screening_repository.dart';
import 'package:healty_mobile/domain/usecases/conduct_clinical_chat_usecase.dart';
import 'package:healty_mobile/domain/usecases/get_screening_history_usecase.dart';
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

class _FakeChatUseCase extends ConductClinicalChatUseCase {
  _FakeChatUseCase({this.fail = false}) : super(_UnusedChatRepository());

  final bool fail;

  @override
  Future<List<ChatConversationSummaryEntity>> loadConversationList() async {
    if (fail) throw StateError('server unreachable');
    return const [
      ChatConversationSummaryEntity(
        consultationId: 'consult-1',
        createdAt: '2026-01-02T03:04:05Z',
        title: 'Sakit kepala',
        urgency: 'low',
      ),
    ];
  }
}

class _FakeScreeningHistoryUseCase implements GetScreeningHistoryUseCase {
  @override
  IScreeningRepository get repository => throw UnimplementedError();

  @override
  Future<List<ScreeningRecordEntity>> execute({
    String? moduleId,
    String? category,
  }) async => const [];
}

void main() {
  test(
    'medical copy includes server chat and screening history like web',
    () async {
      final state = HealtyAppState(
        chatUseCase: _FakeChatUseCase(),
        getScreeningHistoryUseCase: _FakeScreeningHistoryUseCase(),
      );
      addTearDown(state.dispose);

      final payload = jsonDecode(
        await state.buildMedicalCopyJson(),
      ) as Map<String, dynamic>;

      final chat = payload['chat_history'] as Map<String, dynamic>;
      final conversations = chat['conversations'] as List<dynamic>;
      expect(conversations, hasLength(1));
      expect(
        (conversations.first as Map<String, dynamic>)['consultation_id'],
        'consult-1',
      );
      final screening = payload['screening_history'] as Map<String, dynamic>;
      expect(screening['records'], isEmpty);
    },
  );

  test('medical copy fails instead of writing a partial file', () async {
    final state = HealtyAppState(
      chatUseCase: _FakeChatUseCase(fail: true),
      getScreeningHistoryUseCase: _FakeScreeningHistoryUseCase(),
    );
    addTearDown(state.dispose);

    await expectLater(state.buildMedicalCopyJson(), throwsStateError);
  });
}
