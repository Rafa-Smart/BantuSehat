import '../../domain/entities/medicine_entity.dart';

/// Baris katalog awal (tanpa kata kunci): nama generik, golongan, dan fungsi umum
/// obat tanpa nomor izin edar. Hanya dipakai saat pencarian kosong; hasil
/// pencarian per nama tetap lewat `mapTrustedMedicine` (wajib NIE BPOM).
/// Port 1:1 `web/src/data/radar/general-medicine-mapper.ts`.
MedicineEntity? mapGeneralMedicine(dynamic value) {
  if (value is! Map) return null;
  final row = Map<String, dynamic>.from(value);
  final name = row['generic_name'];
  final classValue = row['drug_class'];
  final requiresPrescription = row['is_prescription_required'];
  final indication = row['indication'];
  final registration = row['bpom_registration_number']?.toString().trim();
  if (name is! String ||
      name.trim().isEmpty ||
      classValue is! String ||
      requiresPrescription is! bool ||
      indication is! String ||
      indication.trim().isEmpty ||
      (registration != null && registration.isNotEmpty)) {
    return null;
  }
  final classification = switch (classValue.trim().toLowerCase()) {
    'bebas' => DrugClassification.bebas,
    'bebas terbatas' => DrugClassification.bebasTerbatas,
    'keras' => DrugClassification.keras,
    _ => null,
  };
  if (classification == null ||
      classification.requiresPrescription != requiresPrescription) {
    return null;
  }
  return MedicineEntity(
    id: null,
    genericName: name.trim(),
    brandNames: const [],
    drugClass: classification,
    indication: indication.trim(),
    standardDosage: '',
    canPurchaseOnline: false,
    isPrescriptionRequired: requiresPrescription,
  );
}
