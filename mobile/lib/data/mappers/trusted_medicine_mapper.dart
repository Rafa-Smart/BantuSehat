import '../../domain/entities/medicine_entity.dart';

/// Parses only catalog rows that carry current product provenance and an
/// internally consistent prescription classification. Invalid rows are hidden.
MedicineEntity? mapTrustedMedicine(dynamic value, {DateTime? now}) {
  final clock = (now ?? DateTime.now()).toUtc();
  if (value is! Map) return null;
  final row = Map<String, dynamic>.from(value);
  final name = row['generic_name'];
  final drugClassValue = row['drug_class'];
  final requiresPrescription = row['is_prescription_required'];
  final canPurchaseOnline = row['can_purchase_online'];
  final registration = row['bpom_registration_number']?.toString().trim();
  final sourceUrl = row['source_url']?.toString().trim();
  final verifiedAtRaw = row['verified_at']?.toString();
  final registrationExpiresRaw = row['registration_expires_at']?.toString();

  if (name is! String ||
      name.trim().isEmpty ||
      drugClassValue is! String ||
      requiresPrescription is! bool ||
      canPurchaseOnline is! bool ||
      registration == null ||
      registration.isEmpty ||
      sourceUrl == null ||
      verifiedAtRaw == null ||
      registrationExpiresRaw == null ||
      !RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(registrationExpiresRaw)) {
    return null;
  }

  final classification = switch (drugClassValue.trim().toLowerCase()) {
    'bebas' || 'obat bebas' => DrugClassification.bebas,
    'bebas terbatas' ||
    'obat bebas terbatas' => DrugClassification.bebasTerbatas,
    'keras' || 'obat keras' || 'resep dokter' => DrugClassification.keras,
    _ => null,
  };
  if (classification == null ||
      classification.requiresPrescription != requiresPrescription ||
      (requiresPrescription && canPurchaseOnline)) {
    return null;
  }

  final uri = Uri.tryParse(sourceUrl);
  int? sourcePort;
  try {
    sourcePort = uri?.port;
  } on FormatException {
    return null;
  }
  DateTime? verifiedAt;
  try {
    verifiedAt = DateTime.parse(verifiedAtRaw).toUtc();
  } on FormatException {
    return null;
  }
  final age = clock.difference(verifiedAt);
  DateTime? registrationExpiresAt;
  try {
    registrationExpiresAt = DateTime.parse(
      '${registrationExpiresRaw}T00:00:00Z',
    );
  } on FormatException {
    return null;
  }
  if (uri == null ||
      uri.scheme != 'https' ||
      uri.host != 'cekbpom.pom.go.id' ||
      uri.userInfo.isNotEmpty ||
      (uri.hasPort && sourcePort != 443) ||
      uri.pathSegments.isEmpty ||
      age.isNegative ||
      age > const Duration(days: 90) ||
      registrationExpiresAt.toIso8601String().substring(0, 10) !=
          registrationExpiresRaw ||
      !registrationExpiresAt.isAfter(
        clock.copyWith(
          hour: 0,
          minute: 0,
          second: 0,
          millisecond: 0,
          microsecond: 0,
        ),
      )) {
    return null;
  }

  final brands = row['brand_names'];
  if (brands is! List || brands.any((brand) => brand is! String)) return null;
  final id = row['id'];
  if (id != null && id is! num) return null;

  return MedicineEntity(
    id: (id as num?)?.toInt(),
    genericName: name.trim(),
    brandNames: List<String>.from(brands),
    drugClass: classification,
    // The BPOM product registry establishes product registration, not clinical
    // indication, dosage, contraindications, or patient-specific suitability.
    indication: '',
    standardDosage: '',
    contraindications: null,
    warnings: 'Data BPOM hanya memverifikasi registrasi produk. Tanyakan indikasi, dosis, dan keamanan kepada apoteker atau dokter.',
    // No provider-specific medicine purchase provenance is verified yet.
    canPurchaseOnline: false,
    onlineSearchQuery: null,
    isPrescriptionRequired: requiresPrescription,
    bpomRegistrationNumber: registration,
    sourceUrl: sourceUrl,
    verifiedAt: verifiedAt.toIso8601String(),
    registrationExpiresAt: registrationExpiresRaw,
  );
}
