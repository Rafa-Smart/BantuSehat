import 'dart:convert';

import '../../domain/entities/skin_entity.dart';
import 'clinical_citation_mapper.dart';
import 'profile_risk_flags_mapper.dart';
import '../../domain/services/patient_scan_summary_mapper.dart';
import 'scan_explanation_mapper.dart';
import 'scan_trace_mapper.dart';

/// Memetakan respons DermaScan backend ke entity; aturan setara
/// `parseSkinScanResponse` di `web/src/domain/scanner/skin-scan-parser.ts`.
SkinScanResultEntity mapSkinScanResponse(Map<String, dynamic> res) {
  // Backend contract: ABCDEAssessmentSchema uses descriptive field names.
  final rawAbcde = res['abcde'];
  if (rawAbcde is! Map ||
      rawAbcde['asymmetry_detected'] is! bool ||
      rawAbcde['border_irregular'] is! bool ||
      rawAbcde['color_variation_count'] is! num ||
      (rawAbcde['estimated_diameter_mm'] != null &&
          rawAbcde['estimated_diameter_mm'] is! num) ||
      (rawAbcde['evolving_signs'] != null &&
          rawAbcde['evolving_signs'] is! bool)) {
    throw const FormatException(
      'Respons analisis kulit tidak memiliki penilaian ABCDE yang lengkap.',
    );
  }
  final asymmetry = rawAbcde['asymmetry_detected'] as bool;
  final borderIrregularity = rawAbcde['border_irregular'] as bool;
  final colorVariationCount = rawAbcde['color_variation_count'] as num;
  final diameterRaw = rawAbcde['estimated_diameter_mm'] as num?;
  final diameterMillimeters = diameterRaw?.toDouble();
  final evolving = rawAbcde['evolving_signs'] as bool?;
  if (colorVariationCount < 0 ||
      (diameterMillimeters != null &&
          (!diameterMillimeters.isFinite || diameterMillimeters < 0))) {
    throw const FormatException(
      'Respons analisis kulit memiliki nilai ABCDE yang tidak valid.',
    );
  }
  final diameterGreaterThan6mm = diameterMillimeters == null
      ? null
      : diameterMillimeters > 6;
  final abcde = AbcdeCriteriaEntity(
    asymmetry: asymmetry,
    borderIrregularity: borderIrregularity,
    colorVariegation: colorVariationCount > 1,
    diameterGreaterThan6mm: diameterGreaterThan6mm,
    evolving: evolving,
    positiveVisualFindings: <bool>[
      asymmetry,
      borderIrregularity,
      colorVariationCount > 1,
    ].where((value) => value).length,
  );

  // The current backend returns the top class and confidence only. Do not
  // invent probabilities for the remaining classes.
  final rawProbs = res['class_probabilities'];
  final classProbabilities = [
    if (rawProbs is List)
      for (final p in rawProbs.whereType<Map>())
        HamClassProbabilityEntity(
          classCode: p['class_code'] is String ? p['class_code'] as String : '',
          label: p['label'] is String ? p['label'] as String : '',
          probability:
              p['probability'] is num && (p['probability'] as num).isFinite
              ? (p['probability'] as num).toDouble()
              : 0.0,
        ),
  ];

  final recordId = res['record_id'];
  final predictedClass = res['predicted_class'];
  final confidenceValue = res['confidence'];
  final riskLevel = res['risk_level'];
  final recommendation = res['kemenkes_triage_guideline'];
  final visualDescription = res['visual_description'];
  final rawCitations = res['citations'];
  if (recordId is! String ||
      recordId.trim().isEmpty ||
      predictedClass is! String ||
      predictedClass.trim().isEmpty ||
      confidenceValue is! num ||
      !confidenceValue.toDouble().isFinite ||
      confidenceValue < 0 ||
      confidenceValue > 1 ||
      riskLevel is! String ||
      !{
        'unknown',
        'low',
        'moderate',
        'high',
        'urgent',
      }.contains(riskLevel.toLowerCase()) ||
      visualDescription is! String ||
      visualDescription.trim().length < 20 ||
      recommendation is! String ||
      recommendation.trim().isEmpty ||
      (rawCitations != null && rawCitations is! List)) {
    throw const FormatException(
      'Respons analisis kulit tidak lengkap atau nilainya tidak valid.',
    );
  }
  final citations = (rawCitations as List<dynamic>? ?? [])
      .map(mapClinicalCitation)
      .toList(growable: false);
  final rawOverlay = res['focus_overlay_base64'] ?? res['gradcam_base64'];
  final visualizationType = res['visualization_type'];
  if ((rawOverlay != null && rawOverlay is! String) ||
      (visualizationType != null &&
          visualizationType != 'approximate_focus_box')) {
    throw const FormatException(
      'Jenis anotasi fokus kulit tidak dikenal atau tidak valid.',
    );
  }
  final overlayRaw = (rawOverlay as String?)?.trim();
  final overlay = overlayRaw == null || overlayRaw.isEmpty ? null : overlayRaw;
  var validPng = false;
  if (overlay != null && overlay.isNotEmpty) {
    try {
      final bytes = base64Decode(overlay.replaceAll(RegExp(r'\s+'), ''));
      validPng =
          bytes.length >= 8 &&
          bytes[0] == 0x89 &&
          bytes[1] == 0x50 &&
          bytes[2] == 0x4e &&
          bytes[3] == 0x47 &&
          bytes[4] == 0x0d &&
          bytes[5] == 0x0a &&
          bytes[6] == 0x1a &&
          bytes[7] == 0x0a;
    } on FormatException {
      validPng = false;
    }
  }
  return SkinScanResultEntity(
    recordId: recordId.trim(),
    predictedClass: predictedClass.trim(),
    label: predictedClass.trim(),
    confidence: confidenceValue.toDouble(),
    abcde: abcde,
    classProbabilities: classProbabilities,
    riskCategory: riskLevel.toLowerCase(),
    visualDescription: visualDescription.trim(),
    recommendation: recommendation.trim(),
    focusOverlayBase64: validPng ? overlay : null,
    citations: citations,
    profileRiskFlags: mapProfileRiskFlags(res['profile_risk_flags']),
    analysisTrace: mapScanTrace(res['analysis_trace']),
    explanation: mapScanExplanation(res['explanation']),
    patientSummary: mapPatientScanSummary(res['patient_summary']),
  );
}
