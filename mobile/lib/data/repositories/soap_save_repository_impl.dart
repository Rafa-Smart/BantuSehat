import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/entities/soap_entity.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../../domain/repositories/i_soap_save_repository.dart';
import '../mappers/soap_evidence_mapper.dart';

class SoapSaveRepositoryImpl implements ISoapSaveRepository {
  SoapSaveRepositoryImpl(this._apiClient);

  final ApiClient _apiClient;

  @override
  Future<SoapEvidencePreview> previewEvidence(SoapSources sources) async {
    final res = await _apiClient.post(
      ApiEndpoints.soapEvidencePreview,
      body: sources.toJson(),
      authenticated: true,
    );
    return parseSoapEvidencePreview(res);
  }

  @override
  Future<SoapSavedRecord> save(Map<String, dynamic> body) async {
    final res = await _apiClient.post(
      ApiEndpoints.soapSave,
      body: body,
      authenticated: true,
    );
    return parseSoapSaveResult(res);
  }

  @override
  Future<List<SoapHistoryItemEntity>> listHistory() async {
    final res = await _apiClient.get(
      ApiEndpoints.soapHistory,
      authenticated: true,
    );
    return mapSoapHistorySummaries(res);
  }
}
