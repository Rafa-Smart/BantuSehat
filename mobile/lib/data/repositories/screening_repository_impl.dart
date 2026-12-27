import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/entities/screening_entities.dart';
import '../../domain/entities/screening_explanation_entity.dart';
import '../../domain/repositories/i_screening_explainer.dart';
import '../../domain/repositories/i_screening_repository.dart';
import '../../domain/services/screening_explanation_mapper.dart';

class ScreeningRepositoryImpl
    implements IScreeningRepository, IScreeningExplainer {
  final ApiClient apiClient;

  ScreeningRepositoryImpl({required this.apiClient});

  @override
  Future<List<ScreeningModuleEntity>> getModules() async {
    final response = await apiClient.get(
      ApiEndpoints.screeningModules,
      cacheTtl: const Duration(minutes: 5),
    );
    if (response is List) {
      return response
          .whereType<Map<String, dynamic>>()
          .map((item) => ScreeningModuleEntity.fromJson(item))
          .toList();
    }
    return const [];
  }

  @override
  Future<ScreeningQuestionEntity?> getNextQuestion(
    String moduleId,
    Map<String, dynamic> answers,
  ) async {
    final response = await apiClient.post(
      ApiEndpoints.screeningNext(moduleId),
      body: {'answers': answers},
      authenticated: true,
    );
    if (response is Map<String, dynamic>) {
      final nextQ = response['next_question'] ?? response['nextQuestion'];
      if (nextQ is Map<String, dynamic>) {
        return ScreeningQuestionEntity.fromJson(nextQ);
      }
    }
    return null;
  }

  @override
  Future<ScreeningEvaluationEntity> evaluateScreening(
    String moduleId,
    Map<String, dynamic> answers,
  ) async {
    final response = await apiClient.post(
      ApiEndpoints.screeningEvaluate(moduleId),
      body: {'answers': answers},
      authenticated: true,
    );
    if (response is Map<String, dynamic>) {
      return ScreeningEvaluationEntity.fromJson(response);
    }
    throw const FormatException('Respons evaluasi skrining tidak valid.');
  }

  @override
  Future<ScreeningExplanationEntity> explainScreening(
    String moduleId,
    Map<String, dynamic> answers,
  ) async {
    final response = await apiClient.post(
      ApiEndpoints.screeningExplain(moduleId),
      body: {'answers': answers},
      authenticated: true,
    );
    return mapScreeningExplanation(response);
  }

  @override
  Future<List<ScreeningRecordEntity>> getScreeningHistory({
    String? moduleId,
    String? category,
  }) async {
    final Map<String, String> queryParams = {};
    if (moduleId != null && moduleId.isNotEmpty && moduleId != 'all') {
      queryParams['module_id'] = moduleId;
    }
    if (category != null && category.isNotEmpty && category != 'all') {
      queryParams['category'] = category;
    }

    final response = await apiClient.get(
      ApiEndpoints.screeningHistory,
      queryParams: queryParams.isNotEmpty ? queryParams : null,
      authenticated: true,
    );

    if (response is Map<String, dynamic>) {
      final records = response['records'];
      if (records is List) {
        return records
            .whereType<Map<String, dynamic>>()
            .map((item) => ScreeningRecordEntity.fromJson(item))
            .toList();
      }
    } else if (response is List) {
      return response
          .whereType<Map<String, dynamic>>()
          .map((item) => ScreeningRecordEntity.fromJson(item))
          .toList();
    }
    return const [];
  }

  @override
  Future<ScreeningRecordEntity?> getScreeningRecordDetail(
    String recordId,
  ) async {
    final response = await apiClient.get(
      ApiEndpoints.screeningHistoryDetail(recordId),
      authenticated: true,
    );
    if (response is Map<String, dynamic>) {
      return ScreeningRecordEntity.fromJson(response);
    }
    return null;
  }

  @override
  Future<bool> deleteScreeningRecord(String recordId) async {
    final response = await apiClient.delete(
      ApiEndpoints.screeningHistoryDetail(recordId),
      authenticated: true,
    );
    if (response is Map<String, dynamic>) {
      return response['deleted'] == true;
    }
    return true;
  }
}
