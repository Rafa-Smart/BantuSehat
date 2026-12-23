import '../../domain/entities/medicine_recommendation_entity.dart';

const _statuses = {'ok', 'blocked', 'no_evidence', 'catalog_unavailable'};
const _bpomProductPrefix = 'https://cekbpom.pom.go.id/produk/';
final _bpomRefPattern = RegExp(r'^EREG[A-Za-z0-9]{1,36}\.\d{1,3}$');

String? _text(Object? value) {
  if (value is! String) return null;
  final trimmed = value.trim();
  return trimmed.isEmpty ? null : trimmed;
}

bool _isHttps(String? value) => value != null && value.startsWith('https://');

/// Produk hanya diterima bila referensi dan tautannya resmi BPOM; selain itu dibuang.
RecommendedProductEntity? _mapProduct(Object? raw) {
  if (raw is! Map) {
    return null;
  }
  final bpomRef = _text(raw['bpom_ref']);
  final name = _text(raw['name']);
  final sourceUrl = _text(raw['source_url']);
  if (bpomRef == null || name == null || sourceUrl == null) {
    return null;
  }
  if (!_bpomRefPattern.hasMatch(bpomRef) ||
      !sourceUrl.startsWith(_bpomProductPrefix)) {
    return null;
  }
  return RecommendedProductEntity(
    bpomRef: bpomRef,
    name: name,
    sourceUrl: sourceUrl,
    registrationExpiresAt: _text(raw['registration_expires_at']),
  );
}

RecommendedMedicineEntity? _mapMedicine(Object? raw) {
  if (raw is! Map) {
    return null;
  }
  final ingredient = _text(raw['ingredient']);
  final matchedName = _text(raw['matched_name']);
  final rationale = _text(raw['rationale']);
  final quote = _text(raw['evidence_quote']);
  final sourceTitle = _text(raw['evidence_source_title']);
  final sourceUrl = _text(raw['evidence_source_url']);
  if (ingredient == null ||
      matchedName == null ||
      rationale == null ||
      quote == null ||
      sourceTitle == null) {
    return null;
  }
  if (!_isHttps(sourceUrl) || raw['requires_prescription'] is! bool) {
    return null;
  }
  final rawProducts = raw['products'];
  final products = rawProducts is List
      ? rawProducts
            .map(_mapProduct)
            .whereType<RecommendedProductEntity>()
            .toList(growable: false)
      : const <RecommendedProductEntity>[];
  if (products.isEmpty) return null;
  return RecommendedMedicineEntity(
    ingredient: ingredient,
    matchedName: matchedName,
    requiresPrescription: raw['requires_prescription'] as bool,
    rationale: rationale,
    evidenceQuote: quote,
    evidenceSourceTitle: sourceTitle,
    evidenceSourceUrl: sourceUrl!,
    products: products,
  );
}

/// Memetakan respons API; bentuk yang tidak dikenal menjadi FormatException, bukan tebakan.
MedicineRecommendationEntity mapMedicineRecommendation(Object? raw) {
  if (raw is! Map) {
    throw const FormatException('Respons rekomendasi obat tidak valid.');
  }
  final status = _text(raw['status']);
  if (status == null || !_statuses.contains(status)) {
    throw const FormatException('Respons rekomendasi obat tidak valid.');
  }
  final rawList = raw['recommendations'];
  final items = rawList is List
      ? rawList
            .map(_mapMedicine)
            .whereType<RecommendedMedicineEntity>()
            .toList(growable: false)
      : const <RecommendedMedicineEntity>[];
  return MedicineRecommendationEntity(status: status, recommendations: items);
}
