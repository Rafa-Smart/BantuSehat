import '../entities/soap_entity.dart';
import '../repositories/i_soap_repository.dart';

class GenerateSoapRmeUseCase {
  final ISoapRepository _repository;

  GenerateSoapRmeUseCase(this._repository);

  Future<SoapRecordEntity> execute({
    String? consultationId,
    double? latitude,
    double? longitude,
  }) async {
    return await _repository.getSoapPreview(
      consultationId: consultationId,
      latitude: latitude,
      longitude: longitude,
    );
  }

  Future<List<SoapHistoryItemEntity>> loadHistory() =>
      _repository is ISoapHistoryRepository
          ? (_repository as ISoapHistoryRepository).listSoapHistory()
          : Future.value(const <SoapHistoryItemEntity>[]);

  Future<SoapRecordEntity> loadSavedRecord(String recordId) =>
      _repository is ISoapHistoryRepository
          ? (_repository as ISoapHistoryRepository).loadSavedSoapRecord(recordId)
          : Future.error(UnsupportedError('Riwayat SOAP tidak tersedia.'));
}
