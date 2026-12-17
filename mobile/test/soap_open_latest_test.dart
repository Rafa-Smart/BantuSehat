import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/soap_entity.dart';
import 'package:healty_mobile/domain/repositories/i_soap_repository.dart';
import 'package:healty_mobile/domain/usecases/generate_soap_rme_usecase.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

class _UnusedRepository implements ISoapRepository {
  @override
  Future<SoapRecordEntity> getSoapPreview({
    String? consultationId,
    double? latitude,
    double? longitude,
    String? manualNote,
  }) => throw UnimplementedError();

  @override
  Future<Map<String, dynamic>> exportSoap({
    required String recordId,
    String format = 'html',
  }) => throw UnimplementedError();
}

class _HistoryUseCase extends GenerateSoapRmeUseCase {
  _HistoryUseCase({this.history = const [], this.historyError}) : super(_UnusedRepository());

  final List<SoapHistoryItemEntity> history;
  final Object? historyError;
  int previewCalls = 0;
  final opened = <String>[];

  @override
  Future<SoapRecordEntity> execute({
    String? consultationId,
    double? latitude,
    double? longitude,
    String? manualNote,
  }) async {
    previewCalls++;
    return _record('baru');
  }

  @override
  Future<List<SoapHistoryItemEntity>> loadHistory() async {
    if (historyError != null) throw historyError!;
    return history;
  }

  @override
  Future<SoapRecordEntity> loadSavedRecord(String recordId) async {
    opened.add(recordId);
    return _record(recordId);
  }
}

SoapHistoryItemEntity _item(String id) => SoapHistoryItemEntity(
  recordId: id,
  recordNumber: 'RME-$id',
  createdAt: '2026-12-01T00:00:00Z',
  chiefComplaint: 'Batuk',
  clinicalSummary: '',
  version: 1,
  entriesCount: 1,
);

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
  test('membuka catatan tersimpan terbaru tanpa membuat dokumen baru', () async {
    final useCase = _HistoryUseCase(history: [_item('terbaru'), _item('lama')]);
    final state = HealtyAppState(soapUseCase: useCase);
    addTearDown(state.dispose);

    await state.openLatestSoap();

    expect(useCase.previewCalls, 0);
    expect(useCase.opened, ['terbaru']);
    expect(state.soapRecord?.recordId, 'terbaru');
    expect(state.soapErrorMessage, isNull);
  });

  test('tanpa catatan tersimpan: kosong, bukan error, dan tidak membuat dokumen', () async {
    final useCase = _HistoryUseCase();
    final state = HealtyAppState(soapUseCase: useCase);
    addTearDown(state.dispose);

    await state.openLatestSoap();

    expect(useCase.previewCalls, 0);
    expect(state.soapRecord, isNull);
    expect(state.soapErrorMessage, isNull);
    expect(state.isLoadingSoap, isFalse);
  });

  test('gagal memuat riwayat tidak memunculkan alert merah', () async {
    final useCase = _HistoryUseCase(historyError: Exception('timeout'));
    final state = HealtyAppState(soapUseCase: useCase);
    addTearDown(state.dispose);

    await state.openLatestSoap();

    expect(state.soapRecord, isNull);
    expect(state.soapErrorMessage, isNull);
    expect(state.isLoadingSoap, isFalse);
  });

  test('tidak menimpa dokumen yang sudah terbuka', () async {
    final useCase = _HistoryUseCase(history: [_item('terbaru')]);
    final state = HealtyAppState(soapUseCase: useCase);
    addTearDown(state.dispose);

    await state.loadSoapPreview();
    await state.openLatestSoap();

    expect(useCase.opened, isEmpty);
    expect(state.soapRecord?.recordId, 'baru');
  });
}
