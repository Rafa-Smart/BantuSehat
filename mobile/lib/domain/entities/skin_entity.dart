import 'clinical_citation_entity.dart';
import 'patient_scan_summary_entity.dart';
import 'scan_explanation_entity.dart';
import 'scan_trace_entity.dart';

class AbcdeCriteriaEntity {
  final bool asymmetry;
  final bool borderIrregularity;
  final bool colorVariegation;
  final bool? diameterGreaterThan6mm;
  final bool? evolving;
  final int positiveVisualFindings;

  const AbcdeCriteriaEntity({
    required this.asymmetry,
    required this.borderIrregularity,
    required this.colorVariegation,
    this.diameterGreaterThan6mm,
    this.evolving,
    required this.positiveVisualFindings,
  });

  bool get isHighSuspicion => positiveVisualFindings >= 3;
}

class HamClassProbabilityEntity {
  final String classCode; // mel, nv, bcc, akiec, bkl, df, vasc
  final String label;
  final double probability;

  const HamClassProbabilityEntity({
    required this.classCode,
    required this.label,
    required this.probability,
  });

  String get percentageText => '${(probability * 100).toStringAsFixed(1)}%';
}

class SkinScanResultEntity {
  final String recordId;
  final String predictedClass;
  final String label;
  final double confidence;
  final AbcdeCriteriaEntity abcde;
  final List<HamClassProbabilityEntity> classProbabilities;
  final String riskCategory; // unknown, low, moderate, high, urgent
  final String visualDescription;
  final String recommendation;
  final String? focusOverlayBase64;
  final List<ClinicalCitationEntity> citations;
  final List<String> profileRiskFlags;
  final List<ScanTraceStepEntity> analysisTrace;
  final ScanExplanationEntity? explanation;
  final PatientScanSummaryEntity? patientSummary;

  const SkinScanResultEntity({
    required this.recordId,
    required this.predictedClass,
    required this.label,
    required this.confidence,
    required this.abcde,
    required this.classProbabilities,
    required this.riskCategory,
    this.visualDescription = '',
    required this.recommendation,
    this.focusOverlayBase64,
    this.citations = const [],
    this.profileRiskFlags = const [],
    this.analysisTrace = const [],
    this.explanation,
    this.patientSummary,
  });

  bool get isMalignantRisk =>
      riskCategory == 'urgent' || riskCategory == 'high';
}
