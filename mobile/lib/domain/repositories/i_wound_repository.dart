import 'dart:io';
import '../entities/wound_entity.dart';

abstract class IWoundRepository {
  Future<WoundScanResultEntity> uploadAndAnalyzeWound({
    required File file,
    String userId = 'guest-patient-01',
    String? patientNotes,
  });
}
