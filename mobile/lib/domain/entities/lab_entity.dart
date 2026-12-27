import 'clinical_citation_entity.dart';
import 'patient_scan_summary_entity.dart';
import 'scan_explanation_entity.dart';

enum BiomarkerStatus {
  normal,
  low,
  high,
  panic;

  static BiomarkerStatus fromString(String val) {
    switch (val.toLowerCase()) {
      case 'low':
        return BiomarkerStatus.low;
      case 'high':
        return BiomarkerStatus.high;
      case 'panic':
      case 'kritis':
        return BiomarkerStatus.panic;
      default:
        return BiomarkerStatus.normal;
    }
  }

  String get label {
    switch (this) {
      case BiomarkerStatus.normal:
        return 'NORMAL';
      case BiomarkerStatus.low:
        return 'RENDAH';
      case BiomarkerStatus.high:
        return 'TINGGI';
      case BiomarkerStatus.panic:
        return 'NILAI PANIK (KRITIS)';
    }
  }
}

class LabBiomarkerEntity {
  final String testName;
  final String loincCode;
  final double value;
  final String unit;
  final BiomarkerStatus status;
  final double? refLow;
  final double? refHigh;
  final double? panicLow;
  final double? panicHigh;
  final String? description;
  final String? referenceSource;

  const LabBiomarkerEntity({
    required this.testName,
    required this.loincCode,
    required this.value,
    required this.unit,
    required this.status,
    this.refLow,
    this.refHigh,
    this.panicLow,
    this.panicHigh,
    this.description,
    this.referenceSource,
  });

  bool get isPanic => status == BiomarkerStatus.panic;
  bool get isAbnormal => status != BiomarkerStatus.normal;
}

class LabReportedPercentage {
  final String testName;
  final double value;

  const LabReportedPercentage({required this.testName, required this.value});
}

class LabScanResultEntity {
  final String? recordId;
  final List<LabBiomarkerEntity> biomarkers;
  final bool hasPanicValues;
  final List<String> panicAlerts;
  final String summary;
  final List<ClinicalCitationEntity> citations;
  final List<String> citedGuidelines;
  final List<LabReportedPercentage> reportedPercentages;
  final ScanExplanationEntity? explanation;
  final PatientScanSummaryEntity? patientSummary;

  /// Baris dokumen yang terbaca tetapi belum dinilai otomatis.
  final List<String> unreadRows;

  const LabScanResultEntity({
    required this.recordId,
    required this.biomarkers,
    required this.hasPanicValues,
    required this.panicAlerts,
    required this.summary,
    this.citations = const [],
    this.citedGuidelines = const [],
    this.reportedPercentages = const [],
    this.explanation,
    this.patientSummary,
    this.unreadRows = const [],
  });
}
