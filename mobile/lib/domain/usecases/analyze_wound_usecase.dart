import 'dart:io';

import '../entities/wound_entity.dart';
import '../repositories/i_wound_repository.dart';

class AnalyzeWoundUseCase {
  final IWoundRepository _repository;

  AnalyzeWoundUseCase(this._repository);

  Future<WoundScanResultEntity> execute({
    required File file,
    String? patientNotes,
    String? consultationId,
  }) async {
    if (!file.existsSync()) {
      throw ArgumentError('Berkas foto luka tidak ditemukan di perangkat');
    }
    final length = await file.length();
    if (length < 100) {
      throw ArgumentError('Ukuran gambar luka tidak valid atau korup');
    }

    return await _repository.uploadAndAnalyzeWound(
      file: file,
      patientNotes: patientNotes,
      consultationId: consultationId,
    );
  }
}
