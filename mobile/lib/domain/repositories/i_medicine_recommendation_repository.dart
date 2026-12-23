import '../entities/medicine_recommendation_entity.dart';

abstract class IMedicineRecommendationRepository {
  Future<MedicineRecommendationEntity> recommend(String question);
}
