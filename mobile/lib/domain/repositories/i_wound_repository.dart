import 'dart:io';

import '../entities/wound_entity.dart';

abstract class IWoundRepository {
  Future<WoundScanResultEntity> uploadAndAnalyzeWound({
    required File file,
    String? patientNotes,
    String? consultationId,
  });
}
