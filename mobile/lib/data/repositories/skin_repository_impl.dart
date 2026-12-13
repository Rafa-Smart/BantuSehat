import 'dart:io';

import '../../domain/entities/scanner_history_entity.dart';
import '../../domain/entities/skin_entity.dart';
import '../../domain/repositories/i_skin_repository.dart';
import '../mappers/skin_scan_mapper.dart';
import '../datasources/medical_remote_datasource.dart';

class SkinRepositoryImpl implements ISkinRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  SkinRepositoryImpl(this._remoteDataSource);

  @override
  Future<SkinScanResultEntity> uploadAndAnalyzeSkinLesion({
    required File file,
    String? patientNotes,
    bool? evolvingSigns,
    String? consultationId,
    bool includeProfile = false,
  }) async {
    final res = await _remoteDataSource.uploadSkinLesion(
      file: file,
      notes: patientNotes,
      evolvingSigns: evolvingSigns,
      consultationId: consultationId,
      includeProfile: includeProfile,
    );

    return mapSkinScanResponse(res);
  }

  @override
  Future<List<SkinScanHistoryItem>> getHistory({int limit = 20}) async {
    final rows = await _remoteDataSource.getSkinHistory(limit: limit);
    return rows
        .whereType<Map>()
        .map(
          (row) => SkinScanHistoryItem.fromJson(Map<String, dynamic>.from(row)),
        )
        .toList(growable: false);
  }
}
