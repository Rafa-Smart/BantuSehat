import '../entities/medicine_entity.dart';
import '../repositories/i_medicine_repository.dart';

class GetMedicineDetailUseCase {
  final IMedicineRepository _repository;

  GetMedicineDetailUseCase(this._repository);

  /// Hanya ref berbentuk PRODUCT_ID.APPLICATION_ID yang diteruskan ke jaringan.
  Future<MedicineEntity?> execute(String ref) {
    final clean = ref.trim();
    if (!isMedicineCatalogRef(clean)) {
      throw const FormatException('Tautan produk obat tidak valid.');
    }
    return _repository.getMedicineDetail(clean);
  }
}
