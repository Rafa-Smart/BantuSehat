import '../../domain/entities/medicine_entity.dart';
import '../../domain/repositories/i_medicine_repository.dart';
import '../datasources/medical_remote_datasource.dart';

class MedicineRepositoryImpl implements IMedicineRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  MedicineRepositoryImpl(this._remoteDataSource);

  @override
  Future<MedicineSearchResultEntity> searchMedicines({
    required String query,
    int limit = 10,
    String? drugClass,
  }) async {
    final res = await _remoteDataSource.searchMedicines(
      query: query,
      limit: limit,
      drugClass: drugClass,
    );

    final rawItems = res['items'] as List<dynamic>? ?? [];
    final items = rawItems.map((item) {
      return MedicineEntity(
        id: (item['id'] as num?)?.toInt() ?? 0,
        genericName: item['generic_name'] ?? '',
        brandNames: List<String>.from(item['brand_names'] ?? []),
        drugClass: DrugClassification.fromString(item['drug_class'] ?? 'Bebas'),
        indication: item['indication'] ?? '',
        standardDosage: item['standard_dosage'] ?? '',
        contraindications: item['contraindications'],
        warnings: item['warnings'],
        canPurchaseOnline: item['can_purchase_online'] ?? false,
        onlineSearchQuery: item['online_search_query'],
        isPrescriptionRequired: item['is_prescription_required'] ?? false,
      );
    }).toList();

    return MedicineSearchResultEntity(
      query: res['query'] ?? query,
      totalFound: res['total_found'] ?? items.length,
      items: items,
    );
  }
}
