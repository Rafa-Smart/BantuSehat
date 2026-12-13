import 'dart:io';

import '../entities/scanner_history_entity.dart';
import '../entities/wound_entity.dart';

abstract class IWoundRepository {
  Future<WoundScanResultEntity> uploadAndAnalyzeWound({
    required File file,
    String? patientNotes,
    String? consultationId,
    bool includeProfile = false,
  });

  Future<List<WoundScanHistoryItem>> getHistory({int limit = 20});
}
