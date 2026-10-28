import 'dart:io';
import '../entities/lab_entity.dart';
import '../repositories/i_lab_repository.dart';

class AnalyzeLabDocumentUseCase {
  final ILabRepository _repository;

  AnalyzeLabDocumentUseCase(this._repository);

  Future<LabScanResultEntity> execute({
    required File file,
    String userId = 'guest-patient-01',
    String gender = 'male',
  }) async {
    if (!file.existsSync()) {
      throw ArgumentError('Berkas laboratorium tidak ditemukan di perangkat');
    }
    final length = await file.length();
    if (length == 0) {
      throw ArgumentError('Ukuran berkas laboratorium kosong (0 byte)');
    }

    return await _repository.uploadAndAnalyzeLabDocument(
      file: file,
      userId: userId,
      gender: gender,
    );
  }
}
