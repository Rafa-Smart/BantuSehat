import '../entities/soap_entity.dart';

abstract class ISoapRepository {
  Future<SoapRecordEntity> getSoapPreview({
    String? consultationId,
    double? latitude,
    double? longitude,
  });

  Future<Map<String, dynamic>> exportSoap({
    required String recordId,
    String format = 'html',
  });
}
