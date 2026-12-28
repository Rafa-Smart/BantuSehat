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

final RegExp _catalogRefPattern = RegExp(r'^EREG[A-Za-z0-9]{1,36}\.\d{1,3}$');
final RegExp _catalogDetailPath = RegExp(
  r'^/produk/(EREG[A-Za-z0-9]{1,36})/(\d{1,3})/detail$',
);

/// Ref produk Cek BPOM (PRODUCT_ID.APPLICATION_ID) yang valid untuk endpoint detail.
bool isMedicineCatalogRef(String ref) => _catalogRefPattern.hasMatch(ref);

/// Mengambil ref dari tautan resmi produk; null bila tautan bukan halaman detail Cek BPOM.
String? medicineCatalogRefFromSourceUrl(String? sourceUrl) {
  if (sourceUrl == null || sourceUrl.isEmpty) return null;
  final uri = Uri.tryParse(sourceUrl);
  if (uri == null || uri.scheme != 'https' || uri.host != 'cekbpom.pom.go.id') {
    return null;
  }
  final match = _catalogDetailPath.firstMatch(uri.path);
  return match == null ? null : '${match.group(1)}.${match.group(2)}';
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

  /// Ref detail katalog live; null bila produk tidak punya tautan detail Cek BPOM.
  String? get catalogRef => medicineCatalogRefFromSourceUrl(sourceUrl);

  String get brandNamesFormatted =>
      brandNames.isEmpty ? '-' : brandNames.join(', ');

  /// Informasi umum nama dan fungsi obat dari katalog awal; tanpa nomor izin edar BPOM.
  bool get isGeneralInfo => (bpomRegistrationNumber ?? '').trim().isEmpty;

  Uri? get bpomVerificationUri {
    final registration = bpomRegistrationNumber?.trim();
    if (registration == null || registration.isEmpty) return null;
    return Uri.https('cekbpom.pom.go.id', '/all-produk', {
      'query': registration,
    });
  }
}
