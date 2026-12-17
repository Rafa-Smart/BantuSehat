enum DrugClassification {
  bebas,
  bebasTerbatas,
  keras;

  static DrugClassification fromString(String val) {
    switch (val.toLowerCase()) {
      case 'obat bebas':
      case 'bebas':
        return DrugClassification.bebas;
      case 'obat bebas terbatas':
      case 'bebas terbatas':
        return DrugClassification.bebasTerbatas;
      case 'obat keras':
      case 'keras':
      case 'resep dokter':
      default:
        return DrugClassification.keras;
    }
  }

  String get displayName {
    switch (this) {
      case DrugClassification.bebas:
        return 'Obat Bebas (Hijau)';
      case DrugClassification.bebasTerbatas:
        return 'Obat Bebas Terbatas (Biru)';
      case DrugClassification.keras:
        return 'Obat Keras / Resep Dokter (Merah - K)';
    }
  }

  bool get requiresPrescription => this == DrugClassification.keras;
}

class MedicineEntity {
  final int? id;
  final String genericName;
  final List<String> brandNames;
  final DrugClassification drugClass;
  final String indication;
  final String standardDosage;
  final String? contraindications;
  final String? warnings;
  final bool canPurchaseOnline;
  final String? onlineSearchQuery;
  final bool isPrescriptionRequired;
  final String? bpomRegistrationNumber;
  final String? sourceUrl;
  final String? verifiedAt;
  final String? registrationExpiresAt;

  const MedicineEntity({
    required this.id,
    required this.genericName,
    required this.brandNames,
    required this.drugClass,
    required this.indication,
    required this.standardDosage,
    this.contraindications,
    this.warnings,
    required this.canPurchaseOnline,
    this.onlineSearchQuery,
    required this.isPrescriptionRequired,
    this.bpomRegistrationNumber,
    this.sourceUrl,
    this.verifiedAt,
    this.registrationExpiresAt,
  });

  String get brandNamesFormatted =>
      brandNames.isEmpty ? '-' : brandNames.join(', ');

  Uri? get bpomVerificationUri {
    final registration = bpomRegistrationNumber?.trim();
    if (registration == null || registration.isEmpty) return null;
    return Uri.https('cekbpom.pom.go.id', '/all-produk', {
      'query': registration,
    });
  }
}
