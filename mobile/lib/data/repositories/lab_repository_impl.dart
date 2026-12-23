import 'dart:io';

import '../../domain/entities/lab_entity.dart';
import '../../domain/repositories/i_lab_repository.dart';
import '../mappers/lab_scan_mapper.dart';
import '../datasources/medical_remote_datasource.dart';

class LabRepositoryImpl implements ILabRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  LabRepositoryImpl(this._remoteDataSource);

  @override
  Future<LabScanResultEntity> uploadAndAnalyzeLabDocument({
    required File file,
    required String gender,
    int? patientAgeYears,
    String? consultationId,
  }) async {
    final res = await _remoteDataSource.uploadLabDocument(
      file: file,
      gender: gender,
      patientAgeYears: patientAgeYears,
      consultationId: consultationId,
    );
    return parseLabScanResponse(res);
  }

  static LabScanResultEntity parseLabScanResponse(Map<String, dynamic> res) =>
      mapLabScanResponse(res);
}
