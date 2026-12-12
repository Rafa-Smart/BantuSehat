import 'dart:io';

import '../entities/wound_entity.dart';
import '../errors/scan_validation_exception.dart';
import '../repositories/i_wound_repository.dart';
import '../services/medical_upload_policy.dart';

class AnalyzeWoundUseCase {
  final IWoundRepository _repository;

  AnalyzeWoundUseCase(this._repository);

  Future<WoundScanResultEntity> execute({
    required File file,
    String? patientNotes,
    String? consultationId,
    bool includeProfile = false,
  }) async {
    final size = await file.exists() ? await file.length() : 0;
    final error = MedicalUploadPolicy.validateImage(
      fileName: file.uri.pathSegments.last,
      sizeBytes: size,
    );
    if (error != null) throw ScanValidationException(error);

    return _repository.uploadAndAnalyzeWound(
      file: file,
      patientNotes: MedicalUploadPolicy.sanitizeNotes(patientNotes),
      consultationId: consultationId,
      includeProfile: includeProfile,
    );
  }
}
