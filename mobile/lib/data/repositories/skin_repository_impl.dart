import 'dart:io';
import '../../domain/entities/skin_entity.dart';
import '../../domain/repositories/i_skin_repository.dart';
import '../datasources/medical_remote_datasource.dart';

class SkinRepositoryImpl implements ISkinRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  SkinRepositoryImpl(this._remoteDataSource);

  @override
  Future<SkinScanResultEntity> uploadAndAnalyzeSkinLesion({
    required File file,
    String userId = 'guest-patient-01',
    String? patientNotes,
  }) async {
    final res = await _remoteDataSource.uploadSkinLesion(
      file: file,
      userId: userId,
      notes: patientNotes,
    );

    final rawAbcde = res['abcde'] as Map<String, dynamic>? ?? {};
    final abcde = AbcdeCriteriaEntity(
      asymmetry: rawAbcde['asymmetry'] ?? false,
      borderIrregularity: rawAbcde['border_irregularity'] ?? false,
      colorVariegation: rawAbcde['color_variegation'] ?? false,
      diameterGreaterThan6mm: rawAbcde['diameter_greater_than_6mm'] ?? false,
      evolving: rawAbcde['evolving'] ?? false,
      totalScore: (rawAbcde['total_score'] as num?)?.toDouble() ?? 0.0,
    );

    final rawProbs = res['class_probabilities'] as List<dynamic>? ?? [];
    final classProbabilities = rawProbs.map((p) {
      return HamClassProbabilityEntity(
        classCode: p['class_code'] ?? '',
        label: p['label'] ?? '',
        probability: (p['probability'] as num?)?.toDouble() ?? 0.0,
      );
    }).toList();

    return SkinScanResultEntity(
      recordId: res['record_id'] ?? DateTime.now().millisecondsSinceEpoch.toString(),
      predictedClass: res['predicted_class'] ?? 'nv',
      label: res['label'] ?? 'Nevus Pigmentosus',
      confidence: (res['confidence'] as num?)?.toDouble() ?? 0.0,
      abcde: abcde,
      classProbabilities: classProbabilities,
      riskCategory: res['risk_category'] ?? 'low',
      recommendation: res['recommendation'] ?? '',
      gradCamHeatmapBase64: res['gradcam_heatmap_base64'],
    );
  }
}
