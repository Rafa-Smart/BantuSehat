import '../entities/screening_entities.dart';
import '../repositories/i_screening_repository.dart';

class GetScreeningHistoryUseCase {
  final IScreeningRepository repository;

  GetScreeningHistoryUseCase({required this.repository});

  Future<List<ScreeningRecordEntity>> execute({
    String? moduleId,
    String? category,
  }) {
    return repository.getScreeningHistory(
      moduleId: moduleId,
      category: category,
    );
  }
}
