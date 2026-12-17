import 'dart:io';

import 'package:healty_mobile/data/datasources/medical_remote_datasource.dart';
import 'package:healty_mobile/data/repositories/radar_repository_impl.dart';

class RadarDatasourceStub extends MedicalRemoteDataSource {
  RadarDatasourceStub(this.response) : super();

  final Map<String, dynamic> response;

  @override
  Future<Map<String, dynamic>> getNearbyFacilities({
    required double latitude,
    required double longitude,
    double radiusKm = 5.0,
    String? facilityType,
    List<String>? medicineKeywords,
    bool onlyOpen24h = false,
    bool onlyEmergency = false,
    String? nameQuery,
  }) async => response;
}

Never fail(String message) => throw StateError(message);

void check(bool condition, String message) {
  if (!condition) fail(message);
}

Map<String, dynamic> facility({
  bool? open24h,
  bool? emergency,
  String source = 'Terverifikasi Kemenkes; https://kemkes.go.id/data/1',
}) => {
  'id': 'facility-1',
  'name': 'Rumah Sakit Contoh',
  'type': 'hospital',
  'is_24_hours': open24h,
  'has_emergency_room': emergency,
  'phone_number': null,
  'address': 'Jalan Contoh 1',
  'city': 'Jakarta',
  'latitude': -6.2,
  'longitude': 106.8,
  'distance_km': 1.2,
  'estimated_duration_mins': null,
  'google_maps_url': 'https://www.google.com/maps/dir/?api=1',
  'emergency_phone_url': null,
  'source': source,
};

Map<String, dynamic> response({
  List<dynamic>? facilities,
  dynamic emergencyFacility,
  List<dynamic> warnings = const [],
}) {
  final rows = facilities ?? [facility(open24h: true, emergency: true)];
  return {
    'user_latitude': -6.2,
    'user_longitude': 106.8,
    'radius_km': 5.0,
    'total_found': rows.length,
    'facilities': rows,
    'emergency_facility': emergencyFacility,
    'recommended_medicines': <dynamic>[],
    'data_warnings': warnings,
  };
}

Future<void> main() async {
  final partial = await RadarRepositoryImpl(
    RadarDatasourceStub(response(warnings: const ['Provider OSM offline.'])),
  ).getNearbyFacilities(latitude: -6.2, longitude: 106.8);
  check(
    partial.dataWarnings.contains('Provider OSM offline.'),
    'Radar provider warnings are visible',
  );

  var invalidRejected = false;
  try {
    await RadarRepositoryImpl(
      RadarDatasourceStub(
        response(facilities: [facility()..remove('address')]),
      ),
    ).getNearbyFacilities(latitude: -6.2, longitude: 106.8);
  } on FormatException {
    invalidRejected = true;
  }
  check(invalidRejected, 'invalid facility rows fail closed');

  final nonEmergency = await RadarRepositoryImpl(
    RadarDatasourceStub(
      response(emergencyFacility: facility(open24h: false, emergency: true)),
    ),
  ).getNearbyFacilities(latitude: -6.2, longitude: 106.8);
  check(
    nonEmergency.emergencyFacility == null,
    'non-24h facility is not IGD spotlight',
  );
  check(
    nonEmergency.dataWarnings.isNotEmpty,
    'invalid IGD spotlight is explained',
  );

  final unverifiedMedicineResponse = response()
    ..['recommended_medicines'] = [
      {
        'generic_name': 'Obat tanpa provenance',
        'brand_names': <String>[],
        'drug_class': 'Belum terverifikasi',
        'can_purchase_online': false,
        'is_prescription_required': false,
      },
    ];
  final unverifiedMedicine = await RadarRepositoryImpl(
    RadarDatasourceStub(unverifiedMedicineResponse),
  ).getNearbyFacilities(latitude: -6.2, longitude: 106.8);
  check(
    unverifiedMedicine.recommendedMedicines.isEmpty &&
        unverifiedMedicine.dataWarnings.any(
          (warning) => warning.contains('provenance BPOM'),
        ),
    'unverified medicines are withheld with an explanation',
  );

  final mismatch = response()..['user_latitude'] = -7.0;
  var mismatchRejected = false;
  try {
    await RadarRepositoryImpl(RadarDatasourceStub(mismatch))
        .getNearbyFacilities(latitude: -6.2, longitude: 106.8);
  } on FormatException {
    mismatchRejected = true;
  }
  check(mismatchRejected, 'server response must match requested coordinates');

  stdout.writeln(
    'PASS: Radar response integrity, partial-source warnings, and verified IGD spotlight',
  );
}
