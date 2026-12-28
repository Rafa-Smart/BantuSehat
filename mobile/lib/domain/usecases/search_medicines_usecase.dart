import '../repositories/i_medicine_repository.dart';

class SearchMedicinesUseCase {
  final IMedicineRepository _repository;

  SearchMedicinesUseCase(this._repository);

  Future<MedicineSearchResultEntity> execute({
    required String query,
    int limit = 10,
    String? drugClass,
  }) async {
    // Kueri kosong adalah katalog awal live dari Cek BPOM (bukan daftar kosong).
    final cleanQ = query.trim();
    final sanitizedLimit = limit.clamp(1, 200);

    return await _repository.searchMedicines(
      query: cleanQ,
      limit: sanitizedLimit,
      drugClass: drugClass,
    );
  }
}
