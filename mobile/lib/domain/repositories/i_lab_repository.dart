import 'dart:io';
import '../entities/lab_entity.dart';

abstract class ILabRepository {
  Future<LabScanResultEntity> uploadAndAnalyzeLabDocument({
    required File file,
    String userId = 'guest-patient-01',
    String gender = 'male',
  });
}
