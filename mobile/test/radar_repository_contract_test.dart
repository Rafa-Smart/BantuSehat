import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/medical_remote_datasource.dart';
import 'package:healty_mobile/data/mappers/radar_nearby_mapper.dart';
import 'package:healty_mobile/data/repositories/radar_repository_impl.dart';

class _RadarDatasource extends MedicalRemoteDataSource {
  _RadarDatasource(this.response) : super();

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

Map<String, dynamic> facility({
  String id = 'facility-1',
  bool? open24h,
  bool? emergency,
  String source = 'Terverifikasi Kemenkes; https://kemkes.go.id/data/1',
}) => {
  'id': id,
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
  List<dynamic> dataWarnings = const [],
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
    'data_warnings': dataWarnings,
  };
}

void main() {
  test(
    'Radar preserves warnings returned when a provider is unavailable',
    () async {
      final repository = RadarRepositoryImpl(
        _RadarDatasource(
          response(
            dataWarnings: const [
              'OpenStreetMap tidak tersedia; hasil parsial.',
            ],
          ),
        ),
      );

      final result = await repository.getNearbyFacilities(
        latitude: -6.2,
        longitude: 106.8,
      );

      expect(result.dataWarnings, [
        'OpenStreetMap tidak tersedia; hasil parsial.',
      ]);
    },
  );

  test(
    'Radar hides invalid facility rows and says so instead of failing the list',
    () async {
      final repository = RadarRepositoryImpl(
        _RadarDatasource(response(facilities: [facility()..remove('address')])),
      );

      final result = await repository.getNearbyFacilities(
        latitude: -6.2,
        longitude: 106.8,
      );

      expect(result.facilities, isEmpty);
      expect(result.dataWarnings, contains(hiddenFacilitiesWarning));
    },
  );

  test('Radar only promotes verified 24-hour emergency facilities', () async {
    final repository = RadarRepositoryImpl(
      _RadarDatasource(
        response(emergencyFacility: facility(open24h: false, emergency: true)),
      ),
    );

    final result = await repository.getNearbyFacilities(
      latitude: -6.2,
      longitude: 106.8,
    );

    expect(result.emergencyFacility, isNull);
    expect(result.dataWarnings, isNotEmpty);
  });

  test(
    'Radar explains when unverified medicine suggestions are withheld',
    () async {
      final repository = RadarRepositoryImpl(
        _RadarDatasource(
          response()
            ..['recommended_medicines'] = [
              {
                'generic_name': 'Obat tanpa provenance',
                'brand_names': <String>[],
                'drug_class': 'Belum terverifikasi',
                'can_purchase_online': false,
                'is_prescription_required': false,
              },
            ],
        ),
      );

      final result = await repository.getNearbyFacilities(
        latitude: -6.2,
        longitude: 106.8,
      );

      expect(result.recommendedMedicines, isEmpty);
      expect(result.dataWarnings.single, contains('provenance BPOM'));
    },
  );

  test(
    'Radar rejects response coordinates that do not match the request',
    () async {
      final mismatched = response()..['user_latitude'] = -7.0;
      final repository = RadarRepositoryImpl(_RadarDatasource(mismatched));

      await expectLater(
        repository.getNearbyFacilities(latitude: -6.2, longitude: 106.8),
        throwsFormatException,
      );
    },
  );
}
