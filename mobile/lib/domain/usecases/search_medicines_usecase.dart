import '../repositories/i_medicine_repository.dart';

class SearchMedicinesUseCase {
  final IMedicineRepository _repository;

  SearchMedicinesUseCase(this._repository);

  Future<MedicineSearchResultEntity> execute({
    required String query,
    int limit = 10,
    String? drugClass,
  }) async {
    final cleanQ = query.trim();
    if (cleanQ.isEmpty) {
      return const MedicineSearchResultEntity(
        query: '',
        totalFound: 0,
        items: [],
      );
    }

    final sanitizedLimit = limit.clamp(1, 50);

    return await _repository.searchMedicines(
      query: cleanQ,
      limit: sanitizedLimit,
      drugClass: drugClass,
    );
  }
}
