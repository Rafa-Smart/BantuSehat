import '../entities/screening_entities.dart';
import '../repositories/i_screening_repository.dart';

class GetNextScreeningQuestionUseCase {
  final IScreeningRepository repository;

  GetNextScreeningQuestionUseCase({required this.repository});

  Future<ScreeningQuestionEntity?> execute(
    String moduleId,
    Map<String, dynamic> answers,
  ) {
    return repository.getNextQuestion(moduleId, answers);
  }
}
