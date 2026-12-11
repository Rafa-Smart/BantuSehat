import 'dart:io';

import '../entities/lab_entity.dart';

abstract class ILabRepository {
  Future<LabScanResultEntity> uploadAndAnalyzeLabDocument({
    required File file,
    required String gender,
    int? patientAgeYears,
    String? consultationId,
  });
}
