import '../../core/network/api_client.dart';
import '../../domain/entities/medicine_entity.dart';
import '../../domain/repositories/i_medicine_repository.dart';
import '../mappers/general_medicine_mapper.dart';
import '../mappers/trusted_medicine_mapper.dart';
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
    // Hasil pencarian hanya produk BPOM; katalog awal (kata kunci kosong)
    // boleh memuat informasi umum nama dan fungsi obat tanpa nomor izin edar.
    final isCatalog = query.trim().isEmpty;
    final items = rawItems
        .map(
          (raw) =>
              mapTrustedMedicine(raw) ??
              (isCatalog ? mapGeneralMedicine(raw) : null),
        )
        .whereType<MedicineEntity>()
        .toList();

    return MedicineSearchResultEntity(
      query: res['query'] ?? query,
      totalFound: res['total_found'] ?? items.length,
      items: items,
    );
  }

  @override
  Future<MedicineEntity?> getMedicineDetail(String ref) async {
    try {
      final res = await _remoteDataSource.getMedicineDetail(ref: ref);
      return mapTrustedMedicine(res);
    } on ApiException catch (e) {
      if (e.statusCode == 404) return null;
      rethrow;
    }
  }
}
