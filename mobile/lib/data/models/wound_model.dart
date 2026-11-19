import '../../domain/entities/clinical_citation_entity.dart';
import '../mappers/clinical_citation_mapper.dart';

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
    final number = json['step_number'];
    final title = json['title'];
    final instruction = json['instruction'];
    final isDoNot = json['is_do_not'];
    if (number is! int ||
        number < 1 ||
        title is! String ||
        title.trim().isEmpty ||
        instruction is! String ||
        instruction.trim().isEmpty ||
        isDoNot is! bool ||
        (json['warning'] != null && json['warning'] is! String)) {
      throw const FormatException('Langkah pertolongan pertama tidak valid.');
    }
    return FirstAidStepModel(
      stepNumber: number,
      title: title,
      instruction: instruction,
      warning: json['warning'],
      isDoNot: isDoNot,
    );
  }
}

class WoundScanResultModel {
  final String recordId;
  final String woundType;
  final String? healingPhase;
  final int? estimatedHealingMinDays;
  final int? estimatedHealingMaxDays;
  final bool infectionSigns;
  final bool tetanusRisk;
  final String emergencyLevel;
  final String clinicalSummary;
  final List<FirstAidStepModel> firstAidSteps;
  final List<String> antiMythWarnings;
  final String medicalDisclaimer;
  final List<ClinicalCitationEntity> citations;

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
    final recordId = json['record_id'];
    final woundType = json['wound_type'];
    final healingPhase = json['healing_phase'];
    final minDays = json['estimated_healing_min_days'];
    final maxDays = json['estimated_healing_max_days'];
    final infection = json['infection_signs'];
    final tetanus = json['tetanus_risk'];
    final emergency = json['emergency_level'];
    final summary = json['clinical_summary'];
    final rawSteps = json['first_aid_steps'];
    final warnings = json['anti_myth_warnings'];
    final disclaimer = json['medical_disclaimer'];
    final rawCitations = json['citations'];
    final noHealingEstimate =
        healingPhase == null && minDays == null && maxDays == null;
    final hasCompleteHealingEstimate =
        healingPhase is String &&
        {
          'inflammatory',
          'proliferative',
          'maturation',
        }.contains(healingPhase) &&
        minDays is int &&
        minDays >= 0 &&
        maxDays is int &&
        maxDays >= minDays;
    if (recordId is! String ||
        recordId.trim().isEmpty ||
        woundType is! String ||
        woundType.trim().isEmpty ||
        !(noHealingEstimate || hasCompleteHealingEstimate) ||
        infection is! bool ||
        tetanus is! bool ||
        emergency is! String ||
        !{'green', 'yellow', 'red'}.contains(emergency) ||
        summary is! String ||
        summary.trim().isEmpty ||
        rawSteps is! List ||
        rawSteps.isEmpty ||
        warnings is! List ||
        warnings.any((warning) => warning is! String) ||
        (rawCitations != null && rawCitations is! List) ||
        disclaimer is! String ||
        disclaimer.trim().isEmpty) {
      throw const FormatException(
        'Respons WoundScan tidak lengkap atau tidak valid.',
      );
    }
    return WoundScanResultModel(
      recordId: recordId,
      woundType: woundType,
      healingPhase: healingPhase,
      estimatedHealingMinDays: minDays,
      estimatedHealingMaxDays: maxDays,
      infectionSigns: infection,
      tetanusRisk: tetanus,
      emergencyLevel: emergency,
      clinicalSummary: summary,
      firstAidSteps: rawSteps.map((s) {
        if (s is! Map<String, dynamic>) {
          throw const FormatException(
            'Langkah pertolongan pertama tidak valid.',
          );
        }
        return FirstAidStepModel.fromJson(s);
      }).toList(),
      antiMythWarnings: List<String>.from(warnings),
      medicalDisclaimer: disclaimer,
      citations: (rawCitations as List<dynamic>? ?? [])
          .map(mapClinicalCitation)
          .toList(growable: false),
    );
  }
}
