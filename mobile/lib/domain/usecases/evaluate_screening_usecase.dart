import '../entities/screening_entities.dart';
import '../repositories/i_screening_repository.dart';

class EvaluateScreeningUseCase {
  final IScreeningRepository repository;

  EvaluateScreeningUseCase({required this.repository});

  Future<ScreeningEvaluationEntity> execute(
    String moduleId,
    Map<String, dynamic> answers,
  ) {
    return repository.evaluateScreening(moduleId, answers);
  }
}
