import 'dart:io';
import '../entities/skin_entity.dart';
import '../repositories/i_skin_repository.dart';

class AnalyzeSkinLesionUseCase {
  final ISkinRepository _repository;

  AnalyzeSkinLesionUseCase(this._repository);

  Future<SkinScanResultEntity> execute({
    required File file,
    String userId = 'guest-patient-01',
    String? patientNotes,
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
      userId: userId,
      patientNotes: patientNotes,
    );
  }
}
