import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/facility_entity.dart';
import 'package:healty_mobile/domain/entities/user_location.dart';
import 'package:healty_mobile/domain/repositories/i_radar_repository.dart';
import 'package:healty_mobile/domain/usecases/find_nearby_facilities_usecase.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

const _nearbyFacility = HealthcareFacilityEntity(
  id: 'f1',
  name: 'RS Terdekat',
  facilityType: 'Rumah Sakit',
  address: '-',
  latitude: -6.9,
  longitude: 107.6,
  distanceKm: 0.4,
  isOpen24h: null,
  hasEmergency: null,
);

class _RecordingRadarRepository implements IRadarRepository {
  final names = <String?>[];

  @override
  Future<GeocodedLocationEntity> geocodeAddress(String query) =>
      throw UnimplementedError();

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
    names.add(nameQuery);
    return const RadarNearbyResultEntity(
      facilities: [_nearbyFacility],
      recommendedMedicines: [],
      locationName: 'Bandung',
    );
  }
}

void main() {
  group('describeFacilitySource', () {
    test('Kemenkes dianggap terverifikasi', () {
      final info = describeFacilitySource(
        'Terverifikasi Kemenkes; https://kemkes.go.id/x; diperiksa 2026-12-01',
      );
      expect(info.verified, isTrue);
      expect(info.label, 'Terverifikasi Kemenkes');
    });

    test('OpenStreetMap dianggap data komunitas', () {
      final info = describeFacilitySource(
        'OpenStreetMap (data komunitas; periksa ulang informasi penting)',
      );
      expect(info.verified, isFalse);
      expect(info.label, 'Data OpenStreetMap, periksa ulang');
    });

    test('sumber kosong belum terverifikasi', () {
      expect(describeFacilitySource(null).verified, isFalse);
    });
  });

  group('pencarian nama faskes', () {
    test('nama dikirim ke repository dan dipertahankan saat radius berubah', () async {
      final repository = _RecordingRadarRepository();
      final state = HealtyAppState(
        radarUseCase: FindNearbyFacilitiesUseCase(repository),
      );
      addTearDown(state.dispose);

      await state.loadRadarNearby(lat: -6.9, lng: 107.6);
      await state.setRadarNameQuery('  hasan sadikin ');
      await state.loadRadarNearby(radiusKm: 10);

      expect(repository.names, [null, 'hasan sadikin', 'hasan sadikin']);
      expect(state.radarNameQuery, 'hasan sadikin');
    });

    test('nama kosong dikirim sebagai null', () async {
      final repository = _RecordingRadarRepository();
      final state = HealtyAppState(
        radarUseCase: FindNearbyFacilitiesUseCase(repository),
      );
      addTearDown(state.dispose);

      await state.loadRadarNearby(lat: -6.9, lng: 107.6);
      await state.setRadarNameQuery('   ');
      expect(repository.names.last, isNull);
    });
  });

  test('UserLocation dipakai agar import tidak terbuang', () {
    expect(UserLocation.fallback.isFallback, isTrue);
  });
}
