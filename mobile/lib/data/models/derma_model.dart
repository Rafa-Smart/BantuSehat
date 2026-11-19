import '../../domain/entities/clinical_citation_entity.dart';
import '../mappers/clinical_citation_mapper.dart';

class ABCDEModel {
  final bool asymmetryDetected;
  final bool borderIrregular;
  final int colorVariationCount;
  final List<String> detectedColors;
  final double? estimatedDiameterMm;
  final bool? evolvingSigns;
  final String clinicalNotes;

  ABCDEModel({
    required this.asymmetryDetected,
    required this.borderIrregular,
    required this.colorVariationCount,
    required this.detectedColors,
    this.estimatedDiameterMm,
    this.evolvingSigns,
    required this.clinicalNotes,
  });

  factory ABCDEModel.fromJson(Map<String, dynamic> json) {
    final asymmetryDetected = json['asymmetry_detected'];
    final borderIrregular = json['border_irregular'];
    final variationCount = json['color_variation_count'];
    final colors = json['detected_colors'];
    final diameter = json['estimated_diameter_mm'];
    final evolving = json['evolving_signs'];
    final notes = json['clinical_notes'];
    if (asymmetryDetected is! bool ||
        borderIrregular is! bool ||
        variationCount is! int ||
        variationCount < 0 ||
        colors is! List ||
        colors.any((color) => color is! String) ||
        (diameter != null &&
            (diameter is! num ||
                !diameter.toDouble().isFinite ||
                diameter < 0)) ||
        (evolving != null && evolving is! bool) ||
        notes is! String) {
      throw const FormatException(
        'Penilaian ABCDE tidak lengkap atau tidak valid.',
      );
    }
    return ABCDEModel(
      asymmetryDetected: asymmetryDetected,
      borderIrregular: borderIrregular,
      colorVariationCount: variationCount,
      detectedColors: List<String>.from(colors),
      estimatedDiameterMm: (diameter as num?)?.toDouble(),
      evolvingSigns: evolving as bool?,
      clinicalNotes: notes,
    );
  }
}

class SkinScanResultModel {
  final String recordId;
  final String predictedClass;
  final double confidence;
  final String riskLevel;
  final ABCDEModel abcde;
  final String focusOverlayBase64;
  final String kemenkesTriageGuideline;
  final String medicalDisclaimer;
  final List<ClinicalCitationEntity> citations;

  SkinScanResultModel({
    required this.recordId,
    required this.predictedClass,
    required this.confidence,
    required this.riskLevel,
    required this.abcde,
    required this.focusOverlayBase64,
    required this.kemenkesTriageGuideline,
    required this.medicalDisclaimer,
    this.citations = const [],
  });

  factory SkinScanResultModel.fromJson(Map<String, dynamic> json) {
    final recordId = json['record_id'];
    final predictedClass = json['predicted_class'];
    final confidence = json['confidence'];
    final riskLevel = json['risk_level'];
    final rawAbcde = json['abcde'];
    final guideline = json['kemenkes_triage_guideline'];
    final disclaimer = json['medical_disclaimer'];
    final rawFocusOverlay = json['focus_overlay_base64'];
    final legacyGradcamAlias = json['gradcam_base64'];
    final visualizationType = json['visualization_type'];
    final rawCitations = json['citations'];
    if (recordId is! String ||
        recordId.trim().isEmpty ||
        predictedClass is! String ||
        predictedClass.trim().isEmpty ||
        confidence is! num ||
        !confidence.toDouble().isFinite ||
        confidence < 0 ||
        confidence > 1 ||
        riskLevel is! String ||
        !{'unknown', 'low', 'moderate', 'high', 'urgent'}.contains(riskLevel) ||
        rawAbcde is! Map<String, dynamic> ||
        guideline is! String ||
        guideline.trim().isEmpty ||
        disclaimer is! String ||
        disclaimer.trim().isEmpty ||
        (rawFocusOverlay != null && rawFocusOverlay is! String) ||
        (legacyGradcamAlias != null && legacyGradcamAlias is! String) ||
        (rawCitations != null && rawCitations is! List) ||
        (visualizationType != null &&
            visualizationType != 'approximate_focus_box')) {
      throw const FormatException(
        'Respons DermaScan tidak lengkap atau tidak valid.',
      );
    }
    return SkinScanResultModel(
      recordId: recordId,
      predictedClass: predictedClass,
      confidence: confidence.toDouble(),
      riskLevel: riskLevel,
      abcde: ABCDEModel.fromJson(rawAbcde),
      focusOverlayBase64:
          (rawFocusOverlay ?? legacyGradcamAlias) as String? ?? '',
      kemenkesTriageGuideline: guideline,
      medicalDisclaimer: disclaimer,
      citations: (rawCitations as List<dynamic>? ?? [])
          .map(mapClinicalCitation)
          .toList(growable: false),
    );
  }
}
