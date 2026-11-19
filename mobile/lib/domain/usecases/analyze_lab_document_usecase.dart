import 'dart:io';

import '../entities/lab_entity.dart';
import '../repositories/i_lab_repository.dart';

class AnalyzeLabDocumentUseCase {
  final ILabRepository _repository;

  AnalyzeLabDocumentUseCase(this._repository);

  Future<LabScanResultEntity> execute({
    required File file,
    required String gender,
    String? consultationId,
  }) async {
    if (gender != 'male' && gender != 'female') {
      throw ArgumentError('Pilih jenis acuan laboratorium terlebih dahulu.');
    }
    if (!file.existsSync()) {
      throw ArgumentError('Berkas laboratorium tidak ditemukan di perangkat');
    }
    final length = await file.length();
    if (length == 0) {
      throw ArgumentError('Ukuran berkas laboratorium kosong (0 byte)');
    }

    return await _repository.uploadAndAnalyzeLabDocument(
      file: file,
      gender: gender,
      consultationId: consultationId,
    );
  }
}
