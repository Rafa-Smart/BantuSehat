import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/facility_entity.dart';
import 'package:healty_mobile/domain/repositories/i_radar_repository.dart';
import 'package:healty_mobile/domain/usecases/find_nearby_facilities_usecase.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

class _ControlledRadarRepository implements IRadarRepository {
  final geocodeCalls = <Completer<GeocodedLocationEntity>>[];
  final nearbyCalls =
      <
        ({
          double latitude,
          double longitude,
          Completer<RadarNearbyResultEntity> result,
        })
      >[];

  @override
  Future<GeocodedLocationEntity> geocodeAddress(String query) {
    final call = Completer<GeocodedLocationEntity>();
    geocodeCalls.add(call);
    return call.future;
  }

  @override
  Future<RadarNearbyResultEntity> getNearbyFacilities({
    required double latitude,
    required double longitude,
    double radiusKm = 5.0,
    String? facilityType,
    List<String>? medicineKeywords,
    bool onlyOpen24h = false,
    bool onlyEmergency = false,
  }) {
    final result = Completer<RadarNearbyResultEntity>();
    nearbyCalls.add((latitude: latitude, longitude: longitude, result: result));
    return result.future;
  }
}

RadarNearbyResultEntity _result(String name) => RadarNearbyResultEntity(
  facilities: const [],
  recommendedMedicines: const [],
  locationName: name,
);

void main() {
  test('Radar ignores an older nearby result that completes last', () async {
    final repository = _ControlledRadarRepository();
    final state = HealtyAppState(
      radarUseCase: FindNearbyFacilitiesUseCase(repository),
    );
    addTearDown(state.dispose);

    final oldRequest = state.loadRadarNearby(lat: -6.2, lng: 106.8);
    final latestRequest = state.loadRadarNearby(lat: -7.2, lng: 107.6);
    repository.nearbyCalls[1].result.complete(_result('Lokasi terbaru'));
    await latestRequest;
    repository.nearbyCalls[0].result.complete(_result('Lokasi lama'));
    await oldRequest;

    expect(state.radarResult?.locationName, 'Lokasi terbaru');
    expect(state.isLoadingRadar, isFalse);
  });

  test(
    'Radar ignores a stale geocode before it can start a nearby lookup',
    () async {
      final repository = _ControlledRadarRepository();
      final state = HealtyAppState(
        radarUseCase: FindNearbyFacilitiesUseCase(repository),
      );
      addTearDown(state.dispose);

      final oldSearch = state.searchRadarLocation('Kota lama');
      final latestSearch = state.searchRadarLocation('Kota terbaru');
      repository.geocodeCalls[1].complete(
        const GeocodedLocationEntity(
          latitude: -7.2,
          longitude: 107.6,
          displayName: 'Kota terbaru',
        ),
      );
      await Future<void>.delayed(Duration.zero);
      expect(repository.nearbyCalls, hasLength(1));
      repository.nearbyCalls.single.result.complete(_result('Lokasi terbaru'));
      await latestSearch;

      repository.geocodeCalls[0].complete(
        const GeocodedLocationEntity(
          latitude: -6.2,
          longitude: 106.8,
          displayName: 'Kota lama',
        ),
      );
      await oldSearch;

      expect(repository.nearbyCalls, hasLength(1));
      expect(state.radarResult?.locationName, 'Lokasi terbaru');
      expect(state.isLoadingRadar, isFalse);
    },
  );
}
