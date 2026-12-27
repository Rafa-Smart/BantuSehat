import '../../domain/entities/lab_entity.dart';
import '../../domain/services/js_number_format.dart';
import 'clinical_citation_mapper.dart';
import 'lab_reported_percentage_mapper.dart';
import '../../domain/services/patient_scan_summary_mapper.dart';
import 'scan_explanation_mapper.dart';

const _statuses = {'low', 'normal', 'high', 'panic'};

/// Port 1:1 `parseLabScanResponse` web; dikunci kontrak `lab_scan_result`.
LabScanResultEntity mapLabScanResponse(Map<String, dynamic> res) {
  final rawBiomarkers = res['items'];
  final totalTests = res['total_tests'];
  final abnormalCount = res['abnormal_count'];
  final panicCount = res['panic_count'];
  final hasPanicValues = res['has_panic_alert'];
  final summary = res['clinical_summary'];
  final rawRecordIds = res['record_ids'];
  if (rawBiomarkers is! List ||
      totalTests is! num ||
      totalTests < 0 ||
      totalTests != rawBiomarkers.length ||
      abnormalCount is! num ||
      abnormalCount < 0 ||
      abnormalCount > totalTests ||
      panicCount is! num ||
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
  final biomarkers = rawBiomarkers.map(_mapBiomarker).toList(growable: false);
  final panicAlerts = [
    for (final b in biomarkers)
      if (b.isPanic) '${b.testName}: ${formatJsNumber(b.value)} ${b.unit}',
  ];
  final actualAbnormal = biomarkers.where((b) => b.isAbnormal).length;
  if (hasPanicValues != panicAlerts.isNotEmpty ||
      panicCount != panicAlerts.length ||
      abnormalCount != actualAbnormal ||
      hasPanicValues != (panicCount > 0)) {
    throw const FormatException(
      'Status nilai kritis LabScan tidak konsisten dengan hasilnya.',
    );
  }
  final rawCitations = res['citations'];
  if (rawCitations is! List) {
    throw const FormatException('Sitasi LabScan tidak valid.');
  }
  final rawGuidelines = res['cited_guidelines'];
  return LabScanResultEntity(
    recordId: rawRecordIds.isEmpty ? null : rawRecordIds.first as String,
    biomarkers: biomarkers,
    hasPanicValues: hasPanicValues,
    panicAlerts: panicAlerts,
    summary: summary.trim(),
    citations: rawCitations.map(mapClinicalCitation).toList(growable: false),
    citedGuidelines: rawGuidelines is List
        ? [
            for (final g in rawGuidelines)
              if (g is String && g.trim().isNotEmpty) g,
          ]
        : const [],
    reportedPercentages: mapLabReportedPercentages(res['reported_percentages']),
    explanation: mapScanExplanation(res['explanation']),
    patientSummary: mapPatientScanSummary(res['patient_summary']),
    unreadRows: [
      if (res['unread_rows'] is List)
        for (final r in res['unread_rows'] as List)
          if (r is String && r.trim().isNotEmpty) r,
    ],
  );
}

LabBiomarkerEntity _mapBiomarker(Object? raw) {
  if (raw is! Map) {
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
      !value.isFinite ||
      unit is! String ||
      unit.trim().isEmpty ||
      status is! String ||
      !_statuses.contains(status.toLowerCase()) ||
      isPanic is! bool ||
      isPanic != (status.toLowerCase() == 'panic') ||
      refLow is! num ||
      refHigh is! num ||
      !refLow.isFinite ||
      !refHigh.isFinite ||
      refLow > refHigh) {
    throw const FormatException(
      'Nilai hasil LabScan tidak valid atau belum lengkap.',
    );
  }
  final description = raw['description'];
  final source = raw['reference_source'];
  return LabBiomarkerEntity(
    testName: name.trim(),
    loincCode: code.trim(),
    value: value.toDouble(),
    unit: unit.trim(),
    status: BiomarkerStatus.fromString(status),
    refLow: refLow.toDouble(),
    refHigh: refHigh.toDouble(),
    description: description is String && description.trim().isNotEmpty
        ? description.trim()
        : null,
    referenceSource: source == 'report' || source == 'standard'
        ? source as String
        : null,
  );
}
