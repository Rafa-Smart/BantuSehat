import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/domain/services/doctor_search_filter.dart';

CommunityMemberEntity _doc(String name, String? specialty) =>
    CommunityMemberEntity.fromJson({
      'user_id': name,
      'display_name': name,
      'role': 'doctor',
      'specialty': specialty,
    });

void main() {
  final doctors = [
    _doc('dr. Laras Pramesti', 'Dokter Umum'),
    _doc('dr. Budi', 'Penyakit Dalam'),
    _doc('dr. Tanpa Spesialis', null),
  ];

  test('menyaring menurut nama tanpa membedakan huruf besar kecil', () {
    expect(filterDoctorsByQuery(doctors, 'LARAS').single.displayName, 'dr. Laras Pramesti');
  });

  test('menyaring menurut spesialisasi', () {
    expect(filterDoctorsByQuery(doctors, 'dalam').single.displayName, 'dr. Budi');
  });

  test('pencarian kosong mengembalikan semua dokter', () {
    expect(filterDoctorsByQuery(doctors, '  '), hasLength(3));
  });
}
