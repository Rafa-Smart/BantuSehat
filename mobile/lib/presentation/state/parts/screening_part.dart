part of '../healty_app_state.dart';

extension HealtyAppStateScreening on HealtyAppState {
  IScreeningRepository get screeningRepository => _screeningRepository;
  Future<List<ScreeningModuleEntity>> getScreeningModules() =>
      _getScreeningModulesUseCase.execute();
  Future<ScreeningQuestionEntity?> getNextScreeningQuestion(
    String moduleId,
    Map<String, dynamic> answers,
  ) => _getNextScreeningQuestionUseCase.execute(moduleId, answers);
  Future<ScreeningEvaluationEntity> evaluateScreening(
    String moduleId,
    Map<String, dynamic> answers,
  ) => _evaluateScreeningUseCase.execute(moduleId, answers);
  Future<List<ScreeningRecordEntity>> getScreeningHistory({
    String? moduleId,
    String? category,
  }) => _getScreeningHistoryUseCase.execute(
    moduleId: moduleId,
    category: category,
  );
  Future<ScreeningRecordEntity?> getScreeningRecordDetail(String recordId) =>
      _getScreeningRecordDetailUseCase.execute(recordId);
  Future<bool> deleteScreeningRecord(String recordId) =>
      _deleteScreeningRecordUseCase.execute(recordId);
}
