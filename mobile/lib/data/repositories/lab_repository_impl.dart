import 'dart:io';
import '../../domain/entities/lab_entity.dart';
import '../../domain/repositories/i_lab_repository.dart';
import '../datasources/medical_remote_datasource.dart';

class LabRepositoryImpl implements ILabRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  LabRepositoryImpl(this._remoteDataSource);

  @override
  Future<LabScanResultEntity> uploadAndAnalyzeLabDocument({
    required File file,
    String userId = 'guest-patient-01',
    String gender = 'male',
  }) async {
    final res = await _remoteDataSource.uploadLabDocument(
      file: file,
      userId: userId,
      gender: gender,
    );

    final rawBiomarkers = res['biomarkers'] as List<dynamic>? ?? [];
    final biomarkers = rawBiomarkers.map((b) {
      return LabBiomarkerEntity(
        testName: b['test_name'] ?? '',
        loincCode: b['loinc_code'] ?? '',
        value: (b['value'] as num?)?.toDouble() ?? 0.0,
        unit: b['unit'] ?? '',
        status: BiomarkerStatus.fromString(b['status'] ?? 'normal'),
        refLow: (b['ref_low'] as num?)?.toDouble(),
        refHigh: (b['ref_high'] as num?)?.toDouble(),
        panicLow: (b['panic_low'] as num?)?.toDouble(),
        panicHigh: (b['panic_high'] as num?)?.toDouble(),
      );
    }).toList();

    final rawPanic = res['panic_alerts'] as List<dynamic>? ?? [];
    final panicAlerts = rawPanic.map((e) => e.toString()).toList();

    final rawGuidelines = res['cited_guidelines'] as List<dynamic>? ?? [];
    final citedGuidelines = rawGuidelines.map((e) => e.toString()).toList();

    return LabScanResultEntity(
      recordId: res['record_id'] ?? DateTime.now().millisecondsSinceEpoch.toString(),
      biomarkers: biomarkers,
      hasPanicValues: res['has_panic_values'] ?? false,
      panicAlerts: panicAlerts,
      summary: res['summary'] ?? '',
      citedGuidelines: citedGuidelines,
    );
  }
}
