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

  Future<List<ScreeningRecordEntity>> getScreeningHistory({
    String? moduleId,
    String? category,
  });

  Future<ScreeningRecordEntity?> getScreeningRecordDetail(String recordId);

  Future<bool> deleteScreeningRecord(String recordId);
}
