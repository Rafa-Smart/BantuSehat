import 'dart:io';

import '../entities/lab_entity.dart';
import '../errors/scan_validation_exception.dart';
import '../repositories/i_lab_repository.dart';
import '../services/medical_upload_policy.dart';

class AnalyzeLabDocumentUseCase {
  final ILabRepository _repository;

  AnalyzeLabDocumentUseCase(this._repository);

  Future<LabScanResultEntity> execute({
    required File file,
    required String gender,
    int? patientAgeYears,
    String? consultationId,
  }) async {
    final size = await file.exists() ? await file.length() : 0;
    final error = MedicalUploadPolicy.validateLab(
      fileName: file.uri.pathSegments.last,
      sizeBytes: size,
      gender: gender,
      patientAgeYears: patientAgeYears,
    );
    if (error != null) throw ScanValidationException(error);

    return _repository.uploadAndAnalyzeLabDocument(
      file: file,
      gender: gender,
      patientAgeYears: patientAgeYears,
      consultationId: consultationId,
    );
  }
}
