import '../../domain/entities/medicine_recommendation_entity.dart';
import '../../domain/repositories/i_medicine_recommendation_repository.dart';
import '../datasources/medical_remote_datasource.dart';
import '../mappers/medicine_recommendation_mapper.dart';

class MedicineRecommendationRepositoryImpl
    implements IMedicineRecommendationRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  MedicineRecommendationRepositoryImpl(this._remoteDataSource);

  @override
  Future<MedicineRecommendationEntity> recommend(String question) async {
    final res = await _remoteDataSource.recommendMedicines(question: question);
    return mapMedicineRecommendation(res);
  }
}
