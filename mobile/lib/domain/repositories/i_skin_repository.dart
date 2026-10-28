import 'dart:io';
import '../entities/skin_entity.dart';

abstract class ISkinRepository {
  Future<SkinScanResultEntity> uploadAndAnalyzeSkinLesion({
    required File file,
    String userId = 'guest-patient-01',
    String? patientNotes,
  });
}
