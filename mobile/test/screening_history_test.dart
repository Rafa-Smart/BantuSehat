import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/data/repositories/screening_repository_impl.dart';
import 'package:healty_mobile/domain/entities/screening_entities.dart';
import 'package:healty_mobile/domain/repositories/i_screening_repository.dart';
import 'package:healty_mobile/domain/usecases/delete_screening_record_usecase.dart';
import 'package:healty_mobile/domain/usecases/get_screening_history_usecase.dart';

class _MockApiClient extends ApiClient {
  dynamic getResponse;
  dynamic deleteResponse;
  String? lastGetUrl;
  Map<String, String>? lastGetQueryParams;
  String? lastDeleteUrl;

  @override
  Future<dynamic> get(
    String url, {
    Map<String, String>? queryParams,
    bool authenticated = false,
    Duration? cacheTtl,
  }) async {
    lastGetUrl = url;
    lastGetQueryParams = queryParams;
    return getResponse;
  }

  @override
  Future<dynamic> delete(
    String url, {
    Map<String, dynamic>? body,
    Duration timeout = ApiClient.timeoutDuration,
    bool authenticated = true,
  }) async {
    lastDeleteUrl = url;
    return deleteResponse;
  }
}

class _MockScreeningRepository implements IScreeningRepository {
  List<ScreeningRecordEntity> recordsToReturn = [];
  bool deleteResultToReturn = true;
  String? lastModuleFilter;
  String? lastCategoryFilter;
  String? lastDeletedId;

  @override
  Future<List<ScreeningModuleEntity>> getModules() async => [];

  @override
  Future<ScreeningQuestionEntity?> getNextQuestion(
    String moduleId,
    Map<String, dynamic> answers,
  ) async =>
      null;

  @override
  Future<ScreeningEvaluationEntity> evaluateScreening(
    String moduleId,
    Map<String, dynamic> answers,
  ) async =>
      throw UnimplementedError();

  @override
  Future<List<ScreeningRecordEntity>> getScreeningHistory({
    String? moduleId,
    String? category,
  }) async {
    lastModuleFilter = moduleId;
    lastCategoryFilter = category;
    return recordsToReturn;
  }

  @override
  Future<ScreeningRecordEntity?> getScreeningRecordDetail(String recordId) async {
    return recordsToReturn.firstWhere((r) => r.id == recordId);
  }

  @override
  Future<bool> deleteScreeningRecord(String recordId) async {
    lastDeletedId = recordId;
    return deleteResultToReturn;
  }
}

void main() {
  group('ScreeningRecordEntity', () {
    test('deserializes properly from complete backend JSON payload', () {
      final json = {
        'id': 'rec-12345',
        'user_id': 'user-abc',
        'module_id': 'hypertension',
        'module_title': 'Skrining Hipertensi & Risiko Kardiovaskular',
        'category': 'chronic',
        'risk_level': 'high',
        'score': 8,
        'answers': {
          'sys_bp': 160,
          'has_family_history': true,
        },
        'triggered_rules': [
          {
            'id': 'rule_sbp_high',
            'explanation': 'Tekanan darah sistolik di atas 140 mmHg terdeteksi.',
            'points': 4,
            'risk_level': 'high',
            'red_flag': true,
          }
        ],
        'red_flags': ['Tekanan Darah Derajat 2'],
        'handoff_triggers': ['radar'],
        'title': 'Hipertensi Derajat 2 Terdeteksi',
        'summary': 'Risiko kardiovaskular tinggi memerlukan pemeriksaan faskes.',
        'next_steps': ['Konsultasi faskes terdekat', 'Catat tensi harian'],
        'disclaimer': 'Skrining bukan pengganti diagnosis dokter.',
        'created_at': '2026-11-24T08:30:00Z',
      };

      final record = ScreeningRecordEntity.fromJson(json);

      expect(record.id, 'rec-12345');
      expect(record.userId, 'user-abc');
      expect(record.moduleId, 'hypertension');
      expect(record.moduleTitle, 'Skrining Hipertensi & Risiko Kardiovaskular');
      expect(record.category, 'chronic');
      expect(record.riskLevel, 'high');
      expect(record.score, 8);
      expect(record.answers['sys_bp'], 160);
      expect(record.triggeredRules.length, 1);
      expect(record.triggeredRules.first.explanation,
          'Tekanan darah sistolik di atas 140 mmHg terdeteksi.');
      expect(record.triggeredRules.first.redFlag, true);
      expect(record.redFlags, contains('Tekanan Darah Derajat 2'));
      expect(record.handoffTriggers, contains('radar'));
      expect(record.title, 'Hipertensi Derajat 2 Terdeteksi');
      expect(record.summary,
          'Risiko kardiovaskular tinggi memerlukan pemeriksaan faskes.');
      expect(record.nextSteps.length, 2);
      expect(record.createdAt, '2026-11-24T08:30:00Z');
    });

    test('handles fallback defaults when fields are missing in JSON', () {
      final json = <String, dynamic>{
        'id': 'rec-minimal',
      };

      final record = ScreeningRecordEntity.fromJson(json);

      expect(record.id, 'rec-minimal');
      expect(record.category, 'mild');
      expect(record.riskLevel, 'low');
      expect(record.score, 0);
      expect(record.triggeredRules, isEmpty);
      expect(record.redFlags, isEmpty);
      expect(record.answers, isEmpty);
      expect(record.nextSteps, isEmpty);
    });
  });

  group('ScreeningHistorySummaryEntity', () {
    test('parses summary metrics correctly', () {
      final json = {
        'total_records': 12,
        'latest_risk_level': 'medium',
        'high_or_emergency_count': 3,
        'by_risk_level': {
          'low': 7,
          'medium': 2,
          'high': 2,
          'emergency': 1,
        },
        'by_category': {
          'chronic': 5,
          'mild': 7,
        },
      };

      final summary = ScreeningHistorySummaryEntity.fromJson(json);

      expect(summary.totalRecords, 12);
      expect(summary.latestRiskLevel, 'medium');
      expect(summary.highOrEmergencyCount, 3);
      expect(summary.byRiskLevel['low'], 7);
      expect(summary.byRiskLevel['emergency'], 1);
      expect(summary.byCategory['chronic'], 5);
      expect(summary.byCategory['mild'], 7);
    });
  });

  group('GetScreeningHistoryUseCase', () {
    test('delegates to repository with module and category filters', () async {
      final mockRepo = _MockScreeningRepository();
      mockRepo.recordsToReturn = [
        const ScreeningRecordEntity(
          id: 'rec-1',
          userId: 'u1',
          moduleId: 'diabetes',
          moduleTitle: 'Diabetes',
          category: 'chronic',
          riskLevel: 'medium',
          score: 5,
          answers: {},
          triggeredRules: [],
          redFlags: [],
          handoffTriggers: [],
          title: 'Hasil Diabetes',
          summary: 'Risiko sedang',
          nextSteps: [],
          disclaimer: '',
          createdAt: '2026-11-24T00:00:00Z',
        )
      ];

      final useCase = GetScreeningHistoryUseCase(repository: mockRepo);
      final results = await useCase.execute(
        moduleId: 'diabetes',
        category: 'chronic',
      );

      expect(results.length, 1);
      expect(results.first.id, 'rec-1');
      expect(mockRepo.lastModuleFilter, 'diabetes');
      expect(mockRepo.lastCategoryFilter, 'chronic');
    });
  });

  group('DeleteScreeningRecordUseCase (UU PDP Right to Erasure)', () {
    test('calls repository deleteScreeningRecord with recordId', () async {
      final mockRepo = _MockScreeningRepository();
      mockRepo.deleteResultToReturn = true;

      final useCase = DeleteScreeningRecordUseCase(repository: mockRepo);
      final success = await useCase.execute('rec-target-to-delete');

      expect(success, true);
      expect(mockRepo.lastDeletedId, 'rec-target-to-delete');
    });
  });

  group('ScreeningRepositoryImpl', () {
    test('getScreeningHistory sends correct query params and parses records',
        () async {
      final mockApi = _MockApiClient();
      mockApi.getResponse = {
        'records': [
          {
            'id': 'rec-api-1',
            'user_id': 'u123',
            'module_id': 'common_cold',
            'module_title': 'Batuk & Pilek',
            'category': 'mild',
            'risk_level': 'low',
            'score': 2,
            'answers': {},
            'triggered_rules': [],
            'red_flags': [],
            'handoff_triggers': [],
            'title': 'Flu Biasa',
            'summary': 'Gejala ringan',
            'next_steps': [],
            'disclaimer': '',
            'created_at': '2026-11-24T01:00:00Z',
          }
        ],
        'total': 1,
      };

      final repo = ScreeningRepositoryImpl(apiClient: mockApi);
      final records = await repo.getScreeningHistory(
        moduleId: 'common_cold',
        category: 'mild',
      );

      expect(records.length, 1);
      expect(records.first.id, 'rec-api-1');
      expect(mockApi.lastGetQueryParams?['module_id'], 'common_cold');
      expect(mockApi.lastGetQueryParams?['category'], 'mild');
    });

    test('deleteScreeningRecord sends DELETE to history detail endpoint',
        () async {
      final mockApi = _MockApiClient();
      mockApi.deleteResponse = {
        'success': true,
        'deleted': true,
        'record_id': 'rec-delete-999',
      };

      final repo = ScreeningRepositoryImpl(apiClient: mockApi);
      final deleted = await repo.deleteScreeningRecord('rec-delete-999');

      expect(deleted, true);
      expect(mockApi.lastDeleteUrl, contains('/screening/history/rec-delete-999'));
    });
  });
}
