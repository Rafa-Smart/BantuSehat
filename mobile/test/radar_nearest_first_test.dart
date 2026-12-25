import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/facility_entity.dart';
import 'package:healty_mobile/domain/repositories/i_radar_repository.dart';
import 'package:healty_mobile/domain/services/radar_query_validation.dart';
import 'package:healty_mobile/domain/usecases/find_nearby_facilities_usecase.dart';

class _FakeRadarRepository implements IRadarRepository {
  _FakeRadarRepository(this.facilitiesByRadius);

  final Map<double, int> facilitiesByRadius;
  final List<double> requestedRadii = [];

  @override
  Future<RadarNearbyResultEntity> getNearbyFacilities({
    required double latitude,
    required double longitude,
    double radiusKm = 5.0,
    String? facilityType,
    List<String>? medicineKeywords,
    bool onlyOpen24h = false,
    bool onlyEmergency = false,
    String? nameQuery,
  }) async {
    requestedRadii.add(radiusKm);
    final count = facilitiesByRadius[radiusKm] ?? 0;
    return RadarNearbyResultEntity(
      facilities: List.generate(
        count,
        (i) => HealthcareFacilityEntity(
          id: '$i',
          name: 'RS $i',
          facilityType: 'Rumah Sakit',
          address: '-',
          latitude: -6.8,
          longitude: 107.0,
          distanceKm: 0.5,
          isOpen24h: null,
          hasEmergency: null,
        ),
      ),
      recommendedMedicines: const [],
      locationName: 'x',
    );
  }

  @override
  Future<GeocodedLocationEntity> geocodeAddress(String query) =>
      throw UnimplementedError();
}

void main() {
  test('tangga radius dimulai dari pilihan lalu naik', () {
    expect(radarRadiusLadderFrom(3), [3, 5, 10, 25, 50]);
    expect(radarRadiusLadderFrom(50), [50]);
    expect(radarRadiusOptionsKm.take(3), [1, 3, 5]);
  });

  test('berhenti di radius pertama yang punya hasil', () async {
    final repo = _FakeRadarRepository({3: 2});
    final result = await FindNearbyFacilitiesUseCase(repo)
        .executeNearestFirst(latitude: -6.8, longitude: 107.0, radiusKm: 1);

    expect(repo.requestedRadii, [1, 3]);
    expect(result.radiusKm, 3);
    expect(result.facilities, hasLength(2));
  });

  test('tidak memperluas bila radius awal sudah ada hasil', () async {
    final repo = _FakeRadarRepository({1: 1});
    await FindNearbyFacilitiesUseCase(repo)
        .executeNearestFirst(latitude: -6.8, longitude: 107.0, radiusKm: 1);

    expect(repo.requestedRadii, [1]);
  });

  test(
    'mengembalikan hasil kosong terakhir bila sampai 50 km kosong',
    () async {
      final repo = _FakeRadarRepository({});
      final result = await FindNearbyFacilitiesUseCase(repo)
          .executeNearestFirst(latitude: -6.8, longitude: 107.0, radiusKm: 1);

      expect(repo.requestedRadii, hasLength(6));
      expect(result.radiusKm, 50);
      expect(result.facilities, isEmpty);
    },
  );
}
