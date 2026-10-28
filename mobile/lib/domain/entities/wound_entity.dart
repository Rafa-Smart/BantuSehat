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
  final String woundType; // burn, laceration, puncture, abrasion, surgical, diabetic_ulcer, infected
  final String label;
  final int? burnDegree; // 1, 2, 3
  final String healingPhase; // hemostasis, inflamasi, proliferasi, maturasi
  final int estimatedHealingDays;
  final bool isInfected;
  final bool tetanusRisk;
  final WoundFirstAidGuidanceEntity firstAid;
  final String recommendation;

  const WoundScanResultEntity({
    required this.recordId,
    required this.woundType,
    required this.label,
    this.burnDegree,
    required this.healingPhase,
    required this.estimatedHealingDays,
    required this.isInfected,
    required this.tetanusRisk,
    required this.firstAid,
    required this.recommendation,
  });

  bool get isSevere => (burnDegree != null && burnDegree! >= 2) || isInfected || tetanusRisk;
}
