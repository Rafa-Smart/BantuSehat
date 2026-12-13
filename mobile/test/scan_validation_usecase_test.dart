import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/data/datasources/medical_remote_datasource.dart';
import 'package:healty_mobile/domain/entities/lab_entity.dart';
import 'package:healty_mobile/domain/entities/scanner_history_entity.dart';
import 'package:healty_mobile/domain/entities/skin_entity.dart';
import 'package:healty_mobile/domain/errors/scan_validation_exception.dart';
import 'package:healty_mobile/domain/repositories/i_lab_repository.dart';
import 'package:healty_mobile/domain/repositories/i_skin_repository.dart';
import 'package:healty_mobile/domain/services/medical_upload_policy.dart';
import 'package:healty_mobile/domain/usecases/analyze_lab_document_usecase.dart';
import 'package:healty_mobile/domain/usecases/analyze_skin_lesion_usecase.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

const _labResult = LabScanResultEntity(
  recordId: 'lab-1',
  biomarkers: [],
  hasPanicValues: false,
  panicAlerts: [],
  summary: 'ringkasan',
  citations: [],
);

class _RecordingLabRepository implements ILabRepository {
  int? age;
  int calls = 0;

  @override
  Future<LabScanResultEntity> uploadAndAnalyzeLabDocument({
    required File file,
    required String gender,
    int? patientAgeYears,
    String? consultationId,
  }) async {
    calls++;
    age = patientAgeYears;
    return _labResult;
  }
}

class _RecordingSkinRepository implements ISkinRepository {
  String? notes = 'unset';

  @override
  Future<SkinScanResultEntity> uploadAndAnalyzeSkinLesion({
    required File file,
    String? patientNotes,
    bool? evolvingSigns,
    String? consultationId,
    bool includeProfile = false,
  }) async {
    notes = patientNotes;
    throw StateError('stop');
  }

  @override
  Future<List<SkinScanHistoryItem>> getHistory({int limit = 20}) async => const [];
}

class _CaptureApiClient extends ApiClient {
  Map<String, String> fields = const {};

  @override
  Future<dynamic> postMultipart({
    required String url,
    required File file,
    required String fileField,
    Map<String, String>? fields,
    Duration timeout = ApiClient.aiTimeoutDuration,
  }) async {
    this.fields = Map.of(fields ?? const {});
    return <String, dynamic>{};
  }
}

Future<File> _tempFile(String name, int bytes) async {
  final dir = await Directory.systemTemp.createTemp('scan-validation');
  addTearDown(() => dir.delete(recursive: true));
  final file = File('${dir.path}/$name');
  await file.writeAsBytes(List<int>.filled(bytes, 1));
  return file;
}

void main() {
  test('lab use case rejects unsupported extension with the web message', () async {
    final repo = _RecordingLabRepository();
    final file = await _tempFile('virus.exe', 10);
    await expectLater(
      AnalyzeLabDocumentUseCase(repo).execute(file: file, gender: 'male'),
      throwsA(isA<ScanValidationException>().having(
        (e) => e.message,
        'message',
        MedicalUploadPolicy.labFormatMessage,
      )),
    );
    expect(repo.calls, 0);
  });

  test('lab use case forwards patient age to the repository', () async {
    final repo = _RecordingLabRepository();
    final file = await _tempFile('hasil.pdf', 10);
    await AnalyzeLabDocumentUseCase(repo).execute(
      file: file,
      gender: 'female',
      patientAgeYears: 34,
    );
    expect(repo.age, 34);
  });

  test('skin use case sends trimmed notes and drops blank notes', () async {
    final repo = _RecordingSkinRepository();
    final file = await _tempFile('lesi.jpg', 10);
    await expectLater(
      AnalyzeSkinLesionUseCase(repo).execute(file: file, patientNotes: '   '),
      throwsStateError,
    );
    expect(repo.notes, isNull);
  });

  test('lab upload sends patient_age_years form field', () async {
    final api = _CaptureApiClient();
    await MedicalRemoteDataSource(apiClient: api).uploadLabDocument(
      file: File('/unused/in-capture'),
      gender: 'male',
      patientAgeYears: 7,
    );
    expect(api.fields['patient_age_years'], '7');
  });

  test('app state shows the validation message instead of the generic fallback', () async {
    final state = HealtyAppState(
      labUseCase: AnalyzeLabDocumentUseCase(_RecordingLabRepository()),
    );
    addTearDown(state.dispose);
    final file = await _tempFile('kosong.pdf', 0);
    state.setSelectedLabFile(file);
    await state.analyzeLabReport(gender: 'female', patientAgeYears: 30);
    expect(state.labErrorMessage, MedicalUploadPolicy.emptyFileMessage);
  });
}
