import 'dart:io';

import '../../domain/entities/lab_entity.dart';
import '../../domain/repositories/i_lab_repository.dart';
import '../datasources/medical_remote_datasource.dart';
import '../mappers/clinical_citation_mapper.dart';
import '../mappers/lab_reported_percentage_mapper.dart';

class LabRepositoryImpl implements ILabRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  LabRepositoryImpl(this._remoteDataSource);

  @override
  Future<LabScanResultEntity> uploadAndAnalyzeLabDocument({
    required File file,
    required String gender,
    int? patientAgeYears,
    String? consultationId,
  }) async {
    final res = await _remoteDataSource.uploadLabDocument(
      file: file,
      gender: gender,
      patientAgeYears: patientAgeYears,
      consultationId: consultationId,
    );
    return parseLabScanResponse(res);
  }

  static LabScanResultEntity parseLabScanResponse(Map<String, dynamic> res) {
    // Backend contract: LabScanResponse.items / extracted_value / ref_min / ref_max.
    // Keep the mapping explicit so an API rename cannot silently render an empty UI.
    final rawBiomarkers = res['items'];
    final totalTests = res['total_tests'];
    final abnormalCount = res['abnormal_count'];
    final panicCount = res['panic_count'];
    final hasPanicValues = res['has_panic_alert'];
    final summary = res['clinical_summary'];
    final rawRecordIds = res['record_ids'];
    if (rawBiomarkers is! List ||
        totalTests is! int ||
        totalTests < 0 ||
        totalTests != rawBiomarkers.length ||
        abnormalCount is! int ||
        abnormalCount < 0 ||
        abnormalCount > totalTests ||
        panicCount is! int ||
        panicCount < 0 ||
        panicCount > abnormalCount ||
        hasPanicValues is! bool ||
        summary is! String ||
        summary.trim().isEmpty ||
        rawRecordIds is! List ||
        rawRecordIds.any((id) => id is! String || id.trim().isEmpty)) {
      throw const FormatException(
        'Respons LabScan tidak lengkap. Hasil tidak dapat ditampilkan dengan aman.',
      );
    }
    final biomarkers = rawBiomarkers.map((raw) {
      if (raw is! Map<String, dynamic>) {
        throw const FormatException(
          'Baris hasil LabScan memiliki format tidak valid.',
        );
      }
      final name = raw['test_name'];
      final code = raw['loinc_code'];
      final value = raw['extracted_value'];
      final unit = raw['unit'];
      final status = raw['status'];
      final isPanic = raw['is_panic'];
      final refLow = raw['ref_min'];
      final refHigh = raw['ref_max'];
      if (name is! String ||
          name.trim().isEmpty ||
          code is! String ||
          code.trim().isEmpty ||
          value is! num ||
          !value.toDouble().isFinite ||
          unit is! String ||
          unit.trim().isEmpty ||
          status is! String ||
          !{'low', 'normal', 'high', 'panic'}.contains(status.toLowerCase()) ||
          isPanic is! bool ||
          isPanic != (status.toLowerCase() == 'panic') ||
          refLow is! num ||
          refHigh is! num ||
          !refLow.toDouble().isFinite ||
          !refHigh.toDouble().isFinite ||
          refLow > refHigh) {
        throw const FormatException(
          'Nilai hasil LabScan tidak valid atau belum lengkap.',
        );
      }
      return LabBiomarkerEntity(
        testName: name,
        loincCode: code,
        value: value.toDouble(),
        unit: unit,
        status: BiomarkerStatus.fromString(status),
        refLow: refLow.toDouble(),
        refHigh: refHigh.toDouble(),
        description: raw['description'] is String
            ? raw['description'] as String
            : null,
        referenceSource: switch (raw['reference_source']) {
          'report' => 'report',
          'standard' => 'standard',
          _ => null,
        },
      );
    }).toList();

    final panicAlerts = biomarkers
        .where((biomarker) => biomarker.isPanic)
        .map(
          (biomarker) =>
              '${biomarker.testName}: ${biomarker.value} ${biomarker.unit}',
        )
        .toList();
    final actualAbnormalCount = biomarkers
        .where((biomarker) => biomarker.isAbnormal)
        .length;
    if (hasPanicValues != panicAlerts.isNotEmpty ||
        panicCount != panicAlerts.length ||
        abnormalCount != actualAbnormalCount ||
        hasPanicValues != (panicCount > 0)) {
      throw const FormatException(
        'Status nilai kritis LabScan tidak konsisten dengan hasilnya.',
      );
    }

    final rawCitations = res['citations'];
    if (rawCitations is! List) {
      throw const FormatException('Sitasi LabScan tidak valid.');
    }
    final citations = rawCitations
        .map(mapClinicalCitation)
        .toList(growable: false);

    return LabScanResultEntity(
      recordId: rawRecordIds.firstOrNull as String?,
      biomarkers: biomarkers,
      hasPanicValues: hasPanicValues,
      panicAlerts: panicAlerts,
      summary: summary,
      citations: citations,
      reportedPercentages: mapLabReportedPercentages(
        res['reported_percentages'],
      ),
    );
  }
}
