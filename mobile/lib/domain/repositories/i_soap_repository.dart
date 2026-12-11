import '../entities/soap_entity.dart';

abstract class ISoapRepository {
  Future<SoapRecordEntity> getSoapPreview({
    String? consultationId,
    double? latitude,
    double? longitude,
    String? manualNote,
  });

  Future<Map<String, dynamic>> exportSoap({
    required String recordId,
    String format = 'html',
  });
}

abstract interface class ISoapHistoryRepository {
  Future<List<SoapHistoryItemEntity>> listSoapHistory();
  Future<SoapRecordEntity> loadSavedSoapRecord(String recordId);
}
