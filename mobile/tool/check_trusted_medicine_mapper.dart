import 'dart:io';

import 'package:healty_mobile/data/mappers/trusted_medicine_mapper.dart';

void main() {
  final product = <String, dynamic>{
    'id': 1,
    'generic_name': 'Produk uji',
    'brand_names': <String>['Merek uji'],
    'drug_class': 'Bebas',
    'is_prescription_required': false,
    'can_purchase_online': false,
    'bpom_registration_number': 'DBL1234567890A1',
    'source_url': 'https://cekbpom.pom.go.id/product/123',
    'verified_at': DateTime.now().toUtc().toIso8601String(),
    'indication': 'Klaim tidak didukung sumber BPOM',
    'standard_dosage': 'Dosis tidak didukung sumber BPOM',
    'warnings': 'Peringatan rekaan',
  };
  final mapped = mapTrustedMedicine(product);
  if (mapped == null ||
      mapped.indication.isNotEmpty ||
      mapped.standardDosage.isNotEmpty ||
      mapped.contraindications != null ||
      mapped.canPurchaseOnline ||
      mapped.onlineSearchQuery != null) {
    throw StateError(
      'Mapper menerima/meneruskan data klinis tanpa sumber klinis.',
    );
  }
  if (mapTrustedMedicine({
        ...product,
        'source_url': 'https://cekbpom.pom.go.id',
      }) !=
      null) {
    throw StateError('Mapper menerima URL katalog tanpa halaman produk.');
  }
  if (mapTrustedMedicine({
        ...product,
        'source_url': 'https://cekbpom.pom.go.id:bad/product/123',
      }) !=
      null) {
    throw StateError('Mapper menerima URL BPOM dengan port rusak.');
  }
  stdout.writeln('PASS: medicine mapper only exposes product provenance.');
}
