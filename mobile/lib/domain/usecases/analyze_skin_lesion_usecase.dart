import 'dart:io';

import '../entities/skin_entity.dart';
import '../errors/scan_validation_exception.dart';
import '../repositories/i_skin_repository.dart';
import '../services/medical_upload_policy.dart';

class AnalyzeSkinLesionUseCase {
  final ISkinRepository _repository;

  AnalyzeSkinLesionUseCase(this._repository);

  Future<SkinScanResultEntity> execute({
    required File file,
    String? patientNotes,
    bool? evolvingSigns,
    String? consultationId,
    bool includeProfile = false,
  }) async {
    final size = await file.exists() ? await file.length() : 0;
    final error = MedicalUploadPolicy.validateImage(
      fileName: file.uri.pathSegments.last,
      sizeBytes: size,
    );
    if (error != null) throw ScanValidationException(error);

    return _repository.uploadAndAnalyzeSkinLesion(
      file: file,
      patientNotes: MedicalUploadPolicy.sanitizeNotes(patientNotes),
      evolvingSigns: evolvingSigns,
      consultationId: consultationId,
      includeProfile: includeProfile,
    );
  }
}
