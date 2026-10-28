import '../entities/medicine_entity.dart';

class MedicineSearchResultEntity {
  final String query;
  final int totalFound;
  final List<MedicineEntity> items;

  const MedicineSearchResultEntity({
    required this.query,
    required this.totalFound,
    required this.items,
  });
}

abstract class IMedicineRepository {
  Future<MedicineSearchResultEntity> searchMedicines({
    required String query,
    int limit = 10,
    String? drugClass,
  });
}
