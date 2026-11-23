import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/entities/screening_entities.dart';
import '../../domain/repositories/i_screening_repository.dart';

class ScreeningRepositoryImpl implements IScreeningRepository {
  final ApiClient apiClient;

  ScreeningRepositoryImpl({required this.apiClient});

  @override
  Future<List<ScreeningModuleEntity>> getModules() async {
    final response = await apiClient.get(ApiEndpoints.screeningModules);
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
    );
    if (response is Map<String, dynamic>) {
      return ScreeningEvaluationEntity.fromJson(response);
    }
    throw const FormatException('Respons evaluasi skrining tidak valid.');
  }
}
