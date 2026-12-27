import 'clinical_citation_entity.dart';
import 'patient_scan_summary_entity.dart';
import 'scan_explanation_entity.dart';
import 'scan_trace_entity.dart';

class WoundFirstAidGuidanceEntity {
  final List<String> dos;
  final List<String> donts;
  final String immediateCleanInstruction;

  const WoundFirstAidGuidanceEntity({
    required this.dos,
    required this.donts,
    required this.immediateCleanInstruction,
  });
}

class WoundScanResultEntity {
  final String recordId;
  final String woundType; // diabetic_ulcer is a legacy key for unknown-cause chronic foot-ulcer patterns.
  final String label;
  final int? burnDegree; // 1, 2, 3
  final String? healingPhase;
  final int? estimatedHealingMinDays;
  final int? estimatedHealingMaxDays;
  final int? estimatedHealingDays;
  final bool isInfected;
  final bool tetanusRisk;
  final String emergencyLevel; // green, yellow, red from the clinical taxonomy.
  final WoundFirstAidGuidanceEntity firstAid;
  final String recommendation;
  final List<ClinicalCitationEntity> citations;
  final List<String> profileRiskFlags;
  final List<ScanTraceStepEntity> analysisTrace;
  final ScanExplanationEntity? explanation;
  final PatientScanSummaryEntity? patientSummary;

  const WoundScanResultEntity({
    required this.recordId,
    required this.woundType,
    required this.label,
    this.burnDegree,
    required this.healingPhase,
    required this.estimatedHealingMinDays,
    required this.estimatedHealingMaxDays,
    required this.estimatedHealingDays,
    required this.isInfected,
    required this.tetanusRisk,
    required this.emergencyLevel,
    required this.firstAid,
    required this.recommendation,
    this.citations = const [],
    this.profileRiskFlags = const [],
    this.analysisTrace = const [],
    this.explanation,
    this.patientSummary,
  });

  bool get isSevere => emergencyLevel != 'green';
}
