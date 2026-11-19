import 'dart:io';

import '../entities/skin_entity.dart';
import '../repositories/i_skin_repository.dart';

class AnalyzeSkinLesionUseCase {
  final ISkinRepository _repository;

  AnalyzeSkinLesionUseCase(this._repository);

  Future<SkinScanResultEntity> execute({
    required File file,
    String? patientNotes,
    bool? evolvingSigns,
    String? consultationId,
  }) async {
    if (!file.existsSync()) {
      throw ArgumentError('Berkas foto lesi kulit tidak ditemukan');
    }
    final length = await file.length();
    if (length < 100) {
      throw ArgumentError('Ukuran gambar lesi kulit terlalu kecil atau korup');
    }

    return await _repository.uploadAndAnalyzeSkinLesion(
      file: file,
      patientNotes: patientNotes,
      evolvingSigns: evolvingSigns,
      consultationId: consultationId,
    );
  }
}
