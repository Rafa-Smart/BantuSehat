import 'dart:io';

import '../entities/skin_entity.dart';

abstract class ISkinRepository {
  Future<SkinScanResultEntity> uploadAndAnalyzeSkinLesion({
    required File file,
    String? patientNotes,
    bool? evolvingSigns,
    String? consultationId,
  });
}
