import 'dart:io';

import '../../domain/entities/scanner_history_entity.dart';
import '../../domain/entities/wound_entity.dart';
import '../../domain/repositories/i_wound_repository.dart';
import '../datasources/medical_remote_datasource.dart';
import '../mappers/scan_history_mapper.dart';
import '../mappers/wound_scan_mapper.dart';

class WoundRepositoryImpl implements IWoundRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  WoundRepositoryImpl(this._remoteDataSource);

  @override
  Future<WoundScanResultEntity> uploadAndAnalyzeWound({
    required File file,
    String? patientNotes,
    String? consultationId,
    bool includeProfile = false,
  }) async {
    final res = await _remoteDataSource.uploadWoundImage(
      file: file,
      notes: patientNotes,
      consultationId: consultationId,
      includeProfile: includeProfile,
    );

    return mapWoundScanResponse(res);
  }

  @override
  Future<List<WoundScanHistoryItem>> getHistory({int limit = 20}) async {
    final rows = await _remoteDataSource.getWoundHistory(limit: limit);
    return mapWoundScanHistory(rows);
  }
}
