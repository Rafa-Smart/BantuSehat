import 'dart:convert';
import 'dart:io';

import '../../domain/entities/scanner_history_entity.dart';
import '../../domain/entities/skin_entity.dart';
import '../../domain/repositories/i_skin_repository.dart';
import '../mappers/clinical_citation_mapper.dart';
import '../datasources/medical_remote_datasource.dart';

class SkinRepositoryImpl implements ISkinRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  SkinRepositoryImpl(this._remoteDataSource);

  @override
  Future<SkinScanResultEntity> uploadAndAnalyzeSkinLesion({
    required File file,
    String? patientNotes,
    bool? evolvingSigns,
    String? consultationId,
  }) async {
    final res = await _remoteDataSource.uploadSkinLesion(
      file: file,
      notes: patientNotes,
      evolvingSigns: evolvingSigns,
      consultationId: consultationId,
    );

    // Backend contract: ABCDEAssessmentSchema uses descriptive field names.
    final rawAbcde = res['abcde'];
    if (rawAbcde is! Map<String, dynamic> ||
        rawAbcde['asymmetry_detected'] is! bool ||
        rawAbcde['border_irregular'] is! bool ||
        rawAbcde['color_variation_count'] is! int ||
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
    final colorVariationCount = rawAbcde['color_variation_count'] as int;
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
    final rawProbs = res['class_probabilities'] as List<dynamic>? ?? const [];
    final classProbabilities = rawProbs.map((p) {
      return HamClassProbabilityEntity(
        classCode: p['class_code'] ?? '',
        label: p['label'] ?? '',
        probability: (p['probability'] as num?)?.toDouble() ?? 0.0,
      );
    }).toList();

    final recordId = res['record_id'];
    final predictedClass = res['predicted_class'];
    final confidenceValue = res['confidence'];
    final riskLevel = res['risk_level'];
    final recommendation = res['kemenkes_triage_guideline'];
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
        !{'unknown', 'low', 'moderate', 'high', 'urgent'}.contains(riskLevel) ||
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
    final overlay = rawOverlay as String?;
    var validPng = false;
    if (overlay != null && overlay.isNotEmpty) {
      try {
        final bytes = base64Decode(overlay);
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
      recordId: recordId,
      predictedClass: predictedClass,
      label: predictedClass,
      confidence: confidenceValue.toDouble(),
      abcde: abcde,
      classProbabilities: classProbabilities,
      riskCategory: riskLevel,
      recommendation: recommendation,
      focusOverlayBase64: validPng ? overlay : null,
      citations: citations,
    );
  }

  @override
  Future<List<SkinScanHistoryItem>> getHistory({int limit = 20}) async {
    final rows = await _remoteDataSource.getSkinHistory(limit: limit);
    return rows
        .whereType<Map>()
        .map(
          (row) => SkinScanHistoryItem.fromJson(Map<String, dynamic>.from(row)),
        )
        .toList(growable: false);
  }
}
