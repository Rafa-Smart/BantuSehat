import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/trusted_medicine_mapper.dart';
import 'package:healty_mobile/domain/entities/medicine_entity.dart';

Map<String, dynamic> product({
  String drugClass = 'Bebas',
  bool prescription = false,
  bool canPurchase = false,
  String? sourceUrl = 'https://cekbpom.pom.go.id/product/123',
  String? verifiedAt,
}) => {
  'id': 1,
  'generic_name': 'Produk uji',
  'brand_names': ['Merek uji'],
  'drug_class': drugClass,
  'is_prescription_required': prescription,
  'can_purchase_online': canPurchase,
  'bpom_registration_number': 'DBL1234567890A1',
  'source_url': sourceUrl,
  'verified_at': verifiedAt ?? DateTime.now().toUtc().toIso8601String(),
  'registration_expires_at': DateTime.now()
      .toUtc()
      .add(const Duration(days: 120))
      .toIso8601String()
      .substring(0, 10),
};

void main() {
  test('maps a current BPOM sourced product with explicit classification', () {
    final result = mapTrustedMedicine({
      ...product(),
      'indication': 'Klaim indikasi tidak bersumber dari registrasi BPOM',
      'standard_dosage': 'Dosis rekaan',
      'contraindications': 'Kontraindikasi rekaan',
      'warnings': 'Peringatan rekaan',
    });
    expect(result, isNotNull);
    expect(result!.drugClass, DrugClassification.bebas);
    expect(result.sourceUrl, startsWith('https://cekbpom.pom.go.id/'));
    expect(
      result.bpomVerificationUri.toString(),
      'https://cekbpom.pom.go.id/all-produk?query=DBL1234567890A1',
    );
    expect(result.indication, isEmpty);
    expect(result.standardDosage, isEmpty);
    expect(result.contraindications, isNull);
    expect(
      result.warnings,
      contains('Data BPOM hanya memverifikasi registrasi'),
    );
    expect(result.canPurchaseOnline, isFalse);
    expect(result.onlineSearchQuery, isNull);
  });

  test('rejects unknown or conflicting drug classifications', () {
    expect(
      mapTrustedMedicine(product(drugClass: 'Belum terverifikasi')),
      isNull,
    );
    expect(
      mapTrustedMedicine(
        product(drugClass: 'Keras', prescription: true, canPurchase: true),
      ),
      isNull,
    );
  });

  test('rejects missing, non official, and stale product provenance', () {
    expect(
      mapTrustedMedicine({...product(), 'registration_expires_at': null}),
      isNull,
    );
    expect(
      mapTrustedMedicine({
        ...product(),
        'registration_expires_at': '2020-01-01',
      }),
      isNull,
    );
    expect(mapTrustedMedicine(product(sourceUrl: null)), isNull);
    expect(
      mapTrustedMedicine(product(sourceUrl: 'https://cekbpom.pom.go.id')),
      isNull,
    );
    expect(
      mapTrustedMedicine(
        product(sourceUrl: 'https://user@cekbpom.pom.go.id/product/123'),
      ),
      isNull,
    );
    expect(
      mapTrustedMedicine(
        product(sourceUrl: 'https://cekbpom.pom.go.id:bad/product/123'),
      ),
      isNull,
    );
    expect(
      mapTrustedMedicine(product(sourceUrl: 'https://example.org/product')),
      isNull,
    );
    expect(
      mapTrustedMedicine(
        product(
          verifiedAt: DateTime.now()
              .toUtc()
              .subtract(const Duration(days: 91))
              .toIso8601String(),
        ),
      ),
      isNull,
    );
  });
}
