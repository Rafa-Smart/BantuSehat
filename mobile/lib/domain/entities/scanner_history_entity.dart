// Pure Dart entities for DermaScan & WoundScan cloud history records.

class SkinScanHistoryItem {
  final String recordId;
  final String predictedClass;
  final double confidence;
  final String riskLevel;
  final String? imageUrl;
  final String? focusOverlayUrl;
  final String? createdAt;

  const SkinScanHistoryItem({
    required this.recordId,
    required this.predictedClass,
    required this.confidence,
    required this.riskLevel,
    this.imageUrl,
    this.focusOverlayUrl,
    this.createdAt,
  });
}

class WoundScanHistoryItem {
  final String recordId;
  final String woundType;
  final bool infectionSigns;
  final bool? tetanusRisk;
  final String? emergencyLevel;
  final String? clinicalSummary;
  final String? imageUrl;
  final String? createdAt;

  const WoundScanHistoryItem({
    required this.recordId,
    required this.woundType,
    required this.infectionSigns,
    this.tetanusRisk,
    this.emergencyLevel,
    this.clinicalSummary,
    this.imageUrl,
    this.createdAt,
  });
}
