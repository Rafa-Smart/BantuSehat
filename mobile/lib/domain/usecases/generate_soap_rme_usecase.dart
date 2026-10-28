import '../entities/soap_entity.dart';
import '../repositories/i_soap_repository.dart';

class GenerateSoapRmeUseCase {
  final ISoapRepository _repository;

  GenerateSoapRmeUseCase(this._repository);

  Future<SoapRecordEntity> execute({
    String userId = 'guest-patient-01',
    String? consultationId,
    double? latitude,
    double? longitude,
  }) async {
    return await _repository.getSoapPreview(
      userId: userId,
      consultationId: consultationId,
      latitude: latitude,
      longitude: longitude,
    );
  }
}
