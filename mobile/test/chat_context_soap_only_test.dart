import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';
import 'package:healty_mobile/domain/entities/chat_result_context.dart';
import 'package:healty_mobile/domain/repositories/i_chat_repository.dart';
import 'package:healty_mobile/domain/usecases/conduct_clinical_chat_usecase.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';
import 'package:healty_mobile/domain/entities/soap_save_entities.dart';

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
  final List<Map<String, dynamic>?> resultSourcesSent = [];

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
    calls++;
    resultSourcesSent.add(normalizeChatResultSources(resultSources)?.toJson());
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
  test('journey aktif tidak lagi ikut ke chat: konteks hanya dari pilihan SOAP (paritas web)', () async {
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
  });

  test('tombol konsultasi hasil: ID hasil ikut setiap pesan sampai dilepas atau konsultasi baru (paritas web)', () async {
    final useCase = _RecordingChatUseCase();
    final state = HealtyAppState(chatUseCase: useCase);
    addTearDown(state.dispose);

    state.prepareChatDraft(
      'Tolong jelaskan hasil saya',
      resultContext: ChatResultContext.of(
        'Hasil Deteksi Risiko Diabetes',
        const SoapSources(
          screeningRecordId: 'scr-1',
          labRecordIds: [' lab-1 ', 'lab-1'],
        ),
      ),
    );
    expect(state.chatResultContext?.title, 'Hasil Deteksi Risiko Diabetes');

    await state.sendChatMessage('Tolong jelaskan hasil saya');
    await state.sendChatMessage('Apa artinya skor saya?');
    state.releaseChatResultContext();
    await state.sendChatMessage('Pertanyaan umum');

    expect(useCase.resultSourcesSent, [
      {
        'screening_record_id': 'scr-1',
        'lab_record_ids': ['lab-1'],
      },
      {
        'screening_record_id': 'scr-1',
        'lab_record_ids': ['lab-1'],
      },
      null,
    ]);
    expect(useCase.screeningContext, isNull);

    state.prepareChatDraft(
      'Hasil kulit',
      resultContext: ChatResultContext.of(
        'Rujukan Foto DermaScan',
        const SoapSources(skinRecordIds: ['skin-1']),
      ),
    );
    state.startNewConsultation();
    expect(state.chatResultContext, isNull);

    // Tombol tanpa hasil tersimpan tidak membawa konteks.
    expect(ChatResultContext.of('Kosong', const SoapSources()), isNull);
    state.prepareChatDraft('Teks bebas');
    expect(state.chatResultContext, isNull);
  });
}
