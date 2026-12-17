import '../entities/screening_entities.dart';
import '../repositories/i_screening_repository.dart';

/// Mengambil satu rekam skrining (paritas `getRecordDetail` web), dipakai untuk
/// "Lanjutkan Sebelumnya" dan deep link `/app/skrining?record=`.
class GetScreeningRecordDetailUseCase {
  final IScreeningRepository repository;

  GetScreeningRecordDetailUseCase({required this.repository});

  Future<ScreeningRecordEntity?> execute(String recordId) {
    return repository.getScreeningRecordDetail(recordId);
  }
}
