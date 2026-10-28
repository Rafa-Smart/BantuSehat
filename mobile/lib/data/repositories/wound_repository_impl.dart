import 'dart:io';
import '../../domain/entities/wound_entity.dart';
import '../../domain/repositories/i_wound_repository.dart';
import '../datasources/medical_remote_datasource.dart';

class WoundRepositoryImpl implements IWoundRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  WoundRepositoryImpl(this._remoteDataSource);

  @override
  Future<WoundScanResultEntity> uploadAndAnalyzeWound({
    required File file,
    String userId = 'guest-patient-01',
    String? patientNotes,
  }) async {
    final res = await _remoteDataSource.uploadWoundImage(
      file: file,
      userId: userId,
      notes: patientNotes,
    );

    final rawAid = res['first_aid'] as Map<String, dynamic>? ?? {};
    final dos = List<String>.from(rawAid['dos'] ?? []);
    final donts = List<String>.from(rawAid['donts'] ?? []);
    final cleanInst = rawAid['immediate_clean_instruction'] ?? '';

    final firstAid = WoundFirstAidGuidanceEntity(
      dos: dos,
      donts: donts,
      immediateCleanInstruction: cleanInst,
    );

    return WoundScanResultEntity(
      recordId: res['record_id'] ?? DateTime.now().millisecondsSinceEpoch.toString(),
      woundType: res['wound_type'] ?? 'abrasion',
      label: res['label'] ?? 'Luka Lecet (Abrasion)',
      burnDegree: (res['burn_degree'] as num?)?.toInt(),
      healingPhase: res['healing_phase'] ?? 'inflamasi',
      estimatedHealingDays: (res['estimated_healing_days'] as num?)?.toInt() ?? 7,
      isInfected: res['is_infected'] ?? false,
      tetanusRisk: res['tetanus_risk'] ?? false,
      firstAid: firstAid,
      recommendation: res['recommendation'] ?? '',
    );
  }
}
