import '../entities/screening_entities.dart';

abstract class IScreeningRepository {
  Future<List<ScreeningModuleEntity>> getModules();

  Future<ScreeningQuestionEntity?> getNextQuestion(
    String moduleId,
    Map<String, dynamic> answers,
  );

  Future<ScreeningEvaluationEntity> evaluateScreening(
    String moduleId,
    Map<String, dynamic> answers,
  );
}
