import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';
import 'package:healty_mobile/domain/repositories/i_chat_repository.dart';
import 'package:healty_mobile/domain/usecases/conduct_clinical_chat_usecase.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

class _UnusedChatRepository implements IChatRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _RecordingChatUseCase extends ConductClinicalChatUseCase {
  _RecordingChatUseCase() : super(_UnusedChatRepository());

  Map<String, dynamic>? screeningContext;
  String? soapRecordId;
  int? painScale;
  int? durationDays;
  int calls = 0;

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
    String mode = 'standard',
    int deepenRound = 0,
    List<ChatClarificationAnswerEntity> clarificationAnswers = const [],
    bool includeProfile = false,
    void Function(ChatThinkingStepEntity step)? onThinkingStep,
  }) async {
    calls++;
    this.screeningContext = screeningContext;
    this.soapRecordId = soapRecordId;
    this.painScale = painScale;
    this.durationDays = durationDays;
    return ChatMessageEntity(
      id: 'ai-1',
      consultationId: 'c-1',
      sender: 'ai',
      text: 'ok',
      timestamp: DateTime.utc(2026, 1, 1),
    );
  }
}

void main() {
  test(
    'journey aktif tidak lagi ikut ke chat: konteks hanya dari pilihan SOAP (paritas web)',
    () async {
      final useCase = _RecordingChatUseCase();
      final state = HealtyAppState(chatUseCase: useCase);
      addTearDown(state.dispose);

      state.startOrUpdateJourneyFromScreening(
        moduleId: 'respiratory',
        moduleTitle: 'Skrining Pernapasan',
        riskLevel: 'medium',
        score: 7,
        summaryHighlight: 'Batuk 2 minggu.',
        recordId: 'rec-1',
        knownDurationDays: 14,
        knownPainScale: 4,
      );
      state.linkSoapRecordToJourney('soap-journey');
      expect(state.activeJourney?.hasContext, isTrue);

      await state.sendChatMessage('Saya demam');

      expect(useCase.calls, 1);
      expect(useCase.screeningContext, isNull);
      expect(useCase.soapRecordId, isNull);
      expect(useCase.painScale, isNull);
      expect(useCase.durationDays, isNull);
    },
  );
}
