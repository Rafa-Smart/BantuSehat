import 'dart:io';

import '../../domain/entities/scanner_history_entity.dart';
import '../../domain/entities/wound_entity.dart';
import '../../domain/repositories/i_wound_repository.dart';
import '../datasources/medical_remote_datasource.dart';
import '../mappers/clinical_citation_mapper.dart';
import '../mappers/profile_risk_flags_mapper.dart';
import '../mappers/scan_explanation_mapper.dart';
import '../mappers/scan_trace_mapper.dart';

class WoundRepositoryImpl implements IWoundRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  WoundRepositoryImpl(this._remoteDataSource);

  @override
  Future<WoundScanResultEntity> uploadAndAnalyzeWound({
    required File file,
    String? patientNotes,
    String? consultationId,
    bool includeProfile = false,
  }) async {
    final res = await _remoteDataSource.uploadWoundImage(
      file: file,
      notes: patientNotes,
      consultationId: consultationId,
      includeProfile: includeProfile,
    );

    // Backend contract: first_aid_steps is a list of structured steps and
    // anti_myth_warnings contains the explicit DON'T guidance.
    final rawSteps = res['first_aid_steps'];
    final recordId = res['record_id'];
    final woundType = res['wound_type'];
    final healingPhase = res['healing_phase'];
    final minValue = res['estimated_healing_min_days'];
    final maxValue = res['estimated_healing_max_days'];
    final infectionSigns = res['infection_signs'];
    final tetanusRisk = res['tetanus_risk'];
    final emergencyLevel = res['emergency_level'];
    final clinicalSummary = res['clinical_summary'];
    final rawCitations = res['citations'];
    final noHealingEstimate =
        healingPhase == null && minValue == null && maxValue == null;
    final hasCompleteHealingEstimate =
        healingPhase is String &&
        {
          'inflammatory',
          'proliferative',
          'maturation',
        }.contains(healingPhase) &&
        minValue is int &&
        minValue >= 0 &&
        maxValue is int &&
        maxValue >= minValue;
    if (recordId is! String ||
        recordId.trim().isEmpty ||
        woundType is! String ||
        woundType.trim().isEmpty ||
        !(noHealingEstimate || hasCompleteHealingEstimate) ||
        infectionSigns is! bool ||
        tetanusRisk is! bool ||
        emergencyLevel is! String ||
        !{'green', 'yellow', 'red'}.contains(emergencyLevel) ||
        rawSteps is! List ||
        clinicalSummary is! String ||
        (rawCitations != null && rawCitations is! List) ||
        clinicalSummary.trim().isEmpty) {
      throw const FormatException(
        'Respons analisis luka tidak lengkap atau nilainya tidak valid.',
      );
    }
    if (rawSteps.any(
      (step) =>
          step is! Map ||
          step['instruction'] is! String ||
          step['is_do_not'] is! bool,
    )) {
      throw const FormatException(
        'Respons analisis luka memiliki langkah pertolongan pertama yang tidak valid.',
      );
    }
    final dos = rawSteps
        .whereType<Map>()
        .where((step) => step['is_do_not'] != true)
        .map((step) => (step['instruction'] as String).trim())
        .where((instruction) => instruction.isNotEmpty)
        .toList();
    if (dos.isEmpty) {
      throw const FormatException(
        'Respons analisis luka tidak menyertakan langkah pertolongan pertama.',
      );
    }
    final rawWarnings = res['anti_myth_warnings'];
    if (rawWarnings is! List ||
        rawWarnings.any((warning) => warning is! String)) {
      throw const FormatException(
        'Respons analisis luka tidak memiliki daftar peringatan yang valid.',
      );
    }
    final donts = rawWarnings.map((warning) => warning.toString()).toList();
    final citations = (rawCitations as List<dynamic>? ?? [])
        .map(mapClinicalCitation)
        .toList(growable: false);
    final cleanInst = dos.isNotEmpty ? dos.first : '';

    final burnMatch = RegExp(
      r'derajat\s+(\d+)',
      caseSensitive: false,
    ).firstMatch(woundType);

    final firstAid = WoundFirstAidGuidanceEntity(
      dos: dos,
      donts: donts,
      immediateCleanInstruction: cleanInst,
    );

    return WoundScanResultEntity(
      recordId: recordId,
      woundType: woundType,
      label: woundType,
      burnDegree: int.tryParse(burnMatch?.group(1) ?? ''),
      healingPhase: healingPhase,
      estimatedHealingMinDays: minValue,
      estimatedHealingMaxDays: maxValue,
      estimatedHealingDays: minValue,
      isInfected: infectionSigns,
      tetanusRisk: tetanusRisk,
      emergencyLevel: emergencyLevel,
      firstAid: firstAid,
      recommendation: clinicalSummary,
      citations: citations,
      profileRiskFlags: mapProfileRiskFlags(res['profile_risk_flags']),
      analysisTrace: mapScanTrace(res['analysis_trace']),
      explanation: mapScanExplanation(res['explanation']),
    );
  }

  @override
  Future<List<WoundScanHistoryItem>> getHistory({int limit = 20}) async {
    final rows = await _remoteDataSource.getWoundHistory(limit: limit);
    return rows
        .whereType<Map>()
        .map(
          (row) =>
              WoundScanHistoryItem.fromJson(Map<String, dynamic>.from(row)),
        )
        .toList(growable: false);
  }
}
