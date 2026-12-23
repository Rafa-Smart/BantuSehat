import '../entities/medicine_recommendation_entity.dart';
import '../repositories/i_medicine_recommendation_repository.dart';

class RecommendMedicinesUseCase {
  final IMedicineRecommendationRepository _repository;

  const RecommendMedicinesUseCase(this._repository);

  Future<MedicineRecommendationEntity> execute(String question) {
    final clean = question.trim();
    if (clean.length < 3) {
      return Future.value(
        const MedicineRecommendationEntity(status: 'no_evidence'),
      );
    }
    return _repository.recommend(
      clean.length > 1000 ? clean.substring(0, 1000) : clean,
    );
  }
}
