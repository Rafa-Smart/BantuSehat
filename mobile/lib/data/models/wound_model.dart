class FirstAidStepModel {
  final int stepNumber;
  final String title;
  final String instruction;
  final String? warning;
  final bool isDoNot;

  FirstAidStepModel({
    required this.stepNumber,
    required this.title,
    required this.instruction,
    this.warning,
    this.isDoNot = false,
  });

  factory FirstAidStepModel.fromJson(Map<String, dynamic> json) {
    return FirstAidStepModel(
      stepNumber: json['step_number'] ?? 1,
      title: json['title'] ?? '',
      instruction: json['instruction'] ?? '',
      warning: json['warning'],
      isDoNot: json['is_do_not'] ?? false,
    );
  }
}

class WoundScanResultModel {
  final String recordId;
  final String woundType;
  final String healingPhase;
  final int estimatedHealingMinDays;
  final int estimatedHealingMaxDays;
  final bool infectionSigns;
  final bool tetanusRisk;
  final String emergencyLevel;
  final String clinicalSummary;
  final List<FirstAidStepModel> firstAidSteps;
  final List<String> antiMythWarnings;
  final String medicalDisclaimer;
  final List<String> citations;

  WoundScanResultModel({
    required this.recordId,
    required this.woundType,
    required this.healingPhase,
    required this.estimatedHealingMinDays,
    required this.estimatedHealingMaxDays,
    required this.infectionSigns,
    required this.tetanusRisk,
    required this.emergencyLevel,
    required this.clinicalSummary,
    required this.firstAidSteps,
    required this.antiMythWarnings,
    required this.medicalDisclaimer,
    this.citations = const [],
  });

  factory WoundScanResultModel.fromJson(Map<String, dynamic> json) {
    final rawSteps = json['first_aid_steps'] as List<dynamic>? ?? [];
    final rawCitations = json['citations'] as List<dynamic>? ?? [];
    return WoundScanResultModel(
      recordId: json['record_id'] ?? '',
      woundType: json['wound_type'] ?? 'Luka Sayat / Robek',
      healingPhase: json['healing_phase'] ?? 'Fase Inflamasi',
      estimatedHealingMinDays: json['estimated_healing_min_days'] ?? 7,
      estimatedHealingMaxDays: json['estimated_healing_max_days'] ?? 14,
      infectionSigns: json['infection_signs'] ?? false,
      tetanusRisk: json['tetanus_risk'] ?? false,
      emergencyLevel: json['emergency_level'] ?? 'green',
      clinicalSummary: json['clinical_summary'] ?? '',
      firstAidSteps: rawSteps.map((s) => FirstAidStepModel.fromJson(s)).toList(),
      antiMythWarnings: List<String>.from(json['anti_myth_warnings'] ?? []),
      medicalDisclaimer: json['medical_disclaimer'] ?? '',
      citations: rawCitations.map((c) => c is Map ? (c['title'] ?? '') as String : c.toString()).toList(),
    );
  }
}
