class ABCDEModel {
  final bool asymmetryDetected;
  final double asymmetryScore;
  final bool borderIrregular;
  final double borderIrregularityIndex;
  final int colorVariationCount;
  final List<String> detectedColors;
  final double estimatedDiameterMm;
  final bool evolvingSigns;
  final String clinicalNotes;

  ABCDEModel({
    required this.asymmetryDetected,
    required this.asymmetryScore,
    required this.borderIrregular,
    required this.borderIrregularityIndex,
    required this.colorVariationCount,
    required this.detectedColors,
    required this.estimatedDiameterMm,
    required this.evolvingSigns,
    required this.clinicalNotes,
  });

  factory ABCDEModel.fromJson(Map<String, dynamic> json) {
    return ABCDEModel(
      asymmetryDetected: json['asymmetry_detected'] ?? false,
      asymmetryScore: (json['asymmetry_score'] as num?)?.toDouble() ?? 0.0,
      borderIrregular: json['border_irregular'] ?? false,
      borderIrregularityIndex: (json['border_irregularity_index'] as num?)?.toDouble() ?? 0.0,
      colorVariationCount: json['color_variation_count'] ?? 1,
      detectedColors: List<String>.from(json['detected_colors'] ?? []),
      estimatedDiameterMm: (json['estimated_diameter_mm'] as num?)?.toDouble() ?? 0.0,
      evolvingSigns: json['evolving_signs'] ?? false,
      clinicalNotes: json['clinical_notes'] ?? '',
    );
  }
}

class SkinScanResultModel {
  final String recordId;
  final String predictedClass;
  final double confidence;
  final String riskLevel;
  final ABCDEModel abcde;
  final String gradcamBase64;
  final String kemenkesTriageGuideline;
  final String medicalDisclaimer;
  final List<String> citations;

  SkinScanResultModel({
    required this.recordId,
    required this.predictedClass,
    required this.confidence,
    required this.riskLevel,
    required this.abcde,
    required this.gradcamBase64,
    required this.kemenkesTriageGuideline,
    required this.medicalDisclaimer,
    this.citations = const [],
  });

  factory SkinScanResultModel.fromJson(Map<String, dynamic> json) {
    final rawCitations = json['citations'] as List<dynamic>? ?? [];
    return SkinScanResultModel(
      recordId: json['record_id'] ?? '',
      predictedClass: json['predicted_class'] ?? 'Nevus Pigmentosus',
      confidence: (json['confidence'] as num?)?.toDouble() ?? 0.90,
      riskLevel: json['risk_level'] ?? 'low',
      abcde: ABCDEModel.fromJson(json['abcde'] ?? {}),
      gradcamBase64: json['gradcam_base64'] ?? '',
      kemenkesTriageGuideline: json['kemenkes_triage_guideline'] ?? '',
      medicalDisclaimer: json['medical_disclaimer'] ?? '',
      citations: rawCitations.map((c) => c is Map ? (c['title'] ?? '') as String : c.toString()).toList(),
    );
  }
}
