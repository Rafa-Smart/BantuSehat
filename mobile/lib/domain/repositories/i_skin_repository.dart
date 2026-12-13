import 'dart:io';

import '../entities/scanner_history_entity.dart';
import '../entities/skin_entity.dart';

abstract class ISkinRepository {
  Future<SkinScanResultEntity> uploadAndAnalyzeSkinLesion({
    required File file,
    String? patientNotes,
    bool? evolvingSigns,
    String? consultationId,
    bool includeProfile = false,
  });

  Future<List<SkinScanHistoryItem>> getHistory({int limit = 20});
}
