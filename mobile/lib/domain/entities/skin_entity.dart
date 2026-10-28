class AbcdeCriteriaEntity {
  final bool asymmetry;
  final bool borderIrregularity;
  final bool colorVariegation;
  final bool diameterGreaterThan6mm;
  final bool evolving;
  final double totalScore;

  const AbcdeCriteriaEntity({
    required this.asymmetry,
    required this.borderIrregularity,
    required this.colorVariegation,
    required this.diameterGreaterThan6mm,
    required this.evolving,
    required this.totalScore,
  });

  bool get isHighSuspicion => totalScore >= 3.0;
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
  final String riskCategory; // low, moderate, high, urgent
  final String recommendation;
  final String? gradCamHeatmapBase64;

  const SkinScanResultEntity({
    required this.recordId,
    required this.predictedClass,
    required this.label,
    required this.confidence,
    required this.abcde,
    required this.classProbabilities,
    required this.riskCategory,
    required this.recommendation,
    this.gradCamHeatmapBase64,
  });

  bool get isMalignantRisk => riskCategory == 'urgent' || riskCategory == 'high';
}
