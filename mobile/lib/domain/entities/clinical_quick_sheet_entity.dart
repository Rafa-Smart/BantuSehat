/// Bundle ringkasan klinis dari handshake dokter (setara `ClinicalQuickSheetBundle` web).
class ClinicalQuickSheetBundle {
  const ClinicalQuickSheetBundle({
    required this.patientInitials,
    this.ageYears,
    this.gender,
    this.subjective,
    this.chiefComplaint,
    this.durationDays,
    this.allergies = const [],
    this.vitals,
    this.labResults = const [],
    this.skinFindings = const [],
    this.woundFindings = const [],
    this.assessmentImpression,
    this.icd10Suggestions = const [],
    this.planRecommendations = const [],
    this.screeningResult,
  });

  final String patientInitials;
  final num? ageYears;
  final String? gender;
  final String? subjective;
  final String? chiefComplaint;
  final num? durationDays;
  final List<String> allergies;
  final ClinicalVitalsEntity? vitals;
  final List<LabFindingEntity> labResults;
  final List<String> skinFindings;
  final List<String> woundFindings;
  final String? assessmentImpression;
  final List<Icd10SuggestionEntity> icd10Suggestions;
  final List<String> planRecommendations;
  final ScreeningResultEntity? screeningResult;
}

class ClinicalVitalsEntity {
  const ClinicalVitalsEntity({
    this.bloodPressure,
    this.heartRate,
    this.temperature,
    this.oxygenSaturation,
  });

  final String? bloodPressure;
  final num? heartRate;
  final num? temperature;
  final num? oxygenSaturation;
}

class LabFindingEntity {
  const LabFindingEntity({
    required this.parameter,
    required this.value,
    required this.unit,
    required this.referenceRange,
    required this.isAbnormal,
  });

  final String parameter;
  final String value;
  final String unit;
  final String referenceRange;
  final bool isAbnormal;
}

class Icd10SuggestionEntity {
  const Icd10SuggestionEntity({required this.code, required this.name});

  final String code;
  final String name;
}

class ScreeningRuleEntity {
  const ScreeningRuleEntity({required this.description, this.scoreImpact});

  final String description;
  final num? scoreImpact;
}

class ScreeningResultEntity {
  const ScreeningResultEntity({
    required this.moduleTitle,
    required this.riskLevel,
    this.score,
    this.title,
    this.summary,
    this.redFlags = const [],
    this.triggeredRules = const [],
  });

  final String moduleTitle;
  final String riskLevel;
  final num? score;
  final String? title;
  final String? summary;
  final List<String> redFlags;
  final List<ScreeningRuleEntity> triggeredRules;
}
