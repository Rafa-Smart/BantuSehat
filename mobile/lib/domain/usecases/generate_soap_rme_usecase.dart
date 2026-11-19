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
}
