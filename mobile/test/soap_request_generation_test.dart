import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';
import 'package:healty_mobile/domain/entities/soap_entity.dart';
import 'package:healty_mobile/domain/repositories/i_chat_repository.dart';
import 'package:healty_mobile/domain/repositories/i_soap_repository.dart';
import 'package:healty_mobile/domain/usecases/conduct_clinical_chat_usecase.dart';
import 'package:healty_mobile/domain/usecases/export_soap_record_usecase.dart';
import 'package:healty_mobile/domain/usecases/generate_soap_rme_usecase.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';
import 'package:healty_mobile/domain/entities/soap_save_entities.dart';

class _UnusedChatRepository implements IChatRepository {
  @override
  Future<ChatConversationHistoryEntity?> loadLatestHistory() async => null;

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
  }) async => throw UnimplementedError();
}

class _NewConsultationChatUseCase extends ConductClinicalChatUseCase {
  _NewConsultationChatUseCase() : super(_UnusedChatRepository());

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
  }) async => ChatMessageEntity(
    id: 'ai-1',
    consultationId: 'consultation-new',
    sender: 'ai',
    text: 'Pesan diterima.',
    timestamp: DateTime.utc(2026),
  );
}

class _ControlledSoapRepository implements ISoapRepository {
  final previews = <Completer<SoapRecordEntity>>[];
  final exports = <Completer<Map<String, dynamic>>>[];

  @override
  Future<SoapRecordEntity> getSoapPreview({
    String? consultationId,
    double? latitude,
    double? longitude,
    String? manualNote,
  }) {
    final preview = Completer<SoapRecordEntity>();
    previews.add(preview);
    return preview.future;
  }

  @override
  Future<Map<String, dynamic>> exportSoap({
    required String recordId,
    String format = 'html',
  }) {
    final result = Completer<Map<String, dynamic>>();
    exports.add(result);
    return result.future;
  }
}

class _ControlledSoapPreview extends GenerateSoapRmeUseCase {
  _ControlledSoapPreview(super.repository);

  final previews = <Completer<SoapRecordEntity>>[];

  @override
  Future<SoapRecordEntity> execute({
    String? consultationId,
    double? latitude,
    double? longitude,
    String? manualNote,
  }) {
    final result = Completer<SoapRecordEntity>();
    previews.add(result);
    return result.future;
  }
}

class _ControlledSoapExport extends ExportSoapRecordUseCase {
  _ControlledSoapExport(super.repository);

  final exports = <Completer<Map<String, dynamic>>>[];

  @override
  Future<Map<String, dynamic>> execute({
    required String recordId,
    String format = 'html',
  }) {
    final result = Completer<Map<String, dynamic>>();
    exports.add(result);
    return result.future;
  }
}

SoapRecordEntity _record(String id) => SoapRecordEntity(
  recordId: id,
  createdAt: '2026-11-11T00:00:00Z',
  patient: const PatientProfileEntity(
    fullName: 'Pasien',
    maskedNik: '••••1234',
    gender: 'Belum tercatat',
    ageYears: null,
  ),
  subjective: const SoapSubjectiveEntity(
    chiefComplaint: 'Keluhan',
    durationDays: null,
    painScale: null,
  ),
  objective: const SoapObjectiveEntity(
    labFindings: [],
    skinFindings: [],
    woundFindings: [],
    summary: '',
  ),
  assessment: const SoapAssessmentEntity(
    primaryDiagnoses: [],
    icd10Codes: [],
    clinicalImpression: '',
  ),
  plan: const SoapPlanEntity(
    referralRecommendation: '',
    suggestedMedications: [],
    firstAidAction: '',
  ),
  digitalSignatureSha256: List.filled(64, 'a').join(),
  verificationQrUrl: '',
  permenkesStandard: 'Pratinjau, bukan rekam medis resmi.',
);

void main() {
  test('SOAP preview ignores an older response that completes last', () async {
    final repository = _ControlledSoapRepository();
    final useCase = _ControlledSoapPreview(repository);
    final state = HealtyAppState(soapUseCase: useCase);
    addTearDown(state.dispose);

    final oldRequest = state.loadSoapPreview();
    final latestRequest = state.loadSoapPreview();
    useCase.previews[1].complete(_record('latest'));
    await latestRequest;
    useCase.previews[0].complete(_record('stale'));
    await oldRequest;

    expect(state.soapRecord?.recordId, 'latest');
    expect(state.isLoadingSoap, isFalse);
  });

  test(
    'new chat invalidates SOAP preview for the previous consultation',
    () async {
      final repository = _ControlledSoapRepository();
      final previewUseCase = _ControlledSoapPreview(repository);
      final state = HealtyAppState(
        chatUseCase: _NewConsultationChatUseCase(),
        soapUseCase: previewUseCase,
      );
      addTearDown(state.dispose);

      final load = state.loadSoapPreview();
      previewUseCase.previews.single.complete(_record('old-consultation'));
      await load;
      expect(state.soapRecord?.recordId, 'old-consultation');

      await state.sendChatMessage('Keluhan baru');

      expect(state.soapRecord, isNull);
      expect(state.exportedHtml, isNull);
    },
  );

  test('late export cannot attach HTML to a newer SOAP preview', () async {
    final repository = _ControlledSoapRepository();
    final previewUseCase = _ControlledSoapPreview(repository);
    final exportUseCase = _ControlledSoapExport(repository);
    final state = HealtyAppState(
      soapUseCase: previewUseCase,
      exportSoapUseCase: exportUseCase,
    );
    addTearDown(state.dispose);

    final firstLoad = state.loadSoapPreview();
    previewUseCase.previews[0].complete(_record('record-old'));
    await firstLoad;
    final export = state.exportSoapRecord();

    final secondLoad = state.loadSoapPreview();
    previewUseCase.previews[1].complete(_record('record-new'));
    await secondLoad;
    exportUseCase.exports.single.complete({'content': '<!DOCTYPE html>old'});
    await export;

    expect(state.soapRecord?.recordId, 'record-new');
    expect(state.exportedHtml, isNull);
    expect(state.isExportingSoap, isFalse);
  });
}
