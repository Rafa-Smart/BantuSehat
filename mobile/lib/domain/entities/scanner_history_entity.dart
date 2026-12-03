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

  factory SkinScanHistoryItem.fromJson(Map<String, dynamic> json) =>
      SkinScanHistoryItem(
        recordId: json['record_id']?.toString() ?? '',
        predictedClass: json['predicted_class']?.toString() ?? 'Temuan Kulit',
        confidence: (json['confidence'] as num?)?.toDouble() ?? 0.0,
        riskLevel: json['risk_level']?.toString() ?? 'unknown',
        imageUrl: json['image_url']?.toString(),
        focusOverlayUrl: json['focus_overlay_url']?.toString(),
        createdAt: json['created_at']?.toString(),
      );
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

  factory WoundScanHistoryItem.fromJson(Map<String, dynamic> json) =>
      WoundScanHistoryItem(
        recordId: json['record_id']?.toString() ?? '',
        woundType: json['wound_type']?.toString() ?? 'Luka',
        infectionSigns: json['infection_signs'] == true,
        tetanusRisk: json['tetanus_risk'] as bool?,
        emergencyLevel: json['emergency_level']?.toString(),
        clinicalSummary: json['clinical_summary']?.toString(),
        imageUrl: json['image_url']?.toString(),
        createdAt: json['created_at']?.toString(),
      );
}
