import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/facility_entity.dart';
import 'package:healty_mobile/domain/repositories/i_radar_repository.dart';
import 'package:healty_mobile/domain/services/radar_query_validation.dart';
import 'package:healty_mobile/domain/usecases/find_nearby_facilities_usecase.dart';

import 'parity_fixtures.dart';

/// Merekam argumen yang sampai ke repository lalu menghentikan panggilan.
class _StopAfterRecording implements Exception {}

class _RecordingRadarRepository implements IRadarRepository {
  double? radiusKm;
  String? geocodeQuery;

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
    this.radiusKm = radiusKm;
    throw _StopAfterRecording();
  }

  @override
  Future<GeocodedLocationEntity> geocodeAddress(String query) async {
    geocodeQuery = query;
    throw _StopAfterRecording();
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Future<Object?> _errorOf(Future<Object?> Function() run) async {
  try {
    await run();
    return null;
  } catch (e) {
    return e;
  }
}

void main() {
  group('paritas radar_validation (FindNearbyFacilities)', () {
    for (final c in loadParityCases('radar_validation')) {
      test('${c.file}: ${c.description}', () async {
        final i = c.input as Map<String, dynamic>;
        final expected = c.expected as Map<String, dynamic>;
        final repo = _RecordingRadarRepository();
        final uc = FindNearbyFacilitiesUseCase(repo);
        final radius = i['radius_km'] == null
            ? 5.0
            : (i['radius_km'] as num).toDouble();

        final error = await _errorOf(
          () => uc.execute(
            latitude: (i['latitude'] as num).toDouble(),
            longitude: (i['longitude'] as num).toDouble(),
            radiusKm: radius,
          ),
        );

        if (expected.containsKey('error')) {
          expect(error, isA<RadarValidationException>(), reason: c.file);
          expect(error.toString(), expected['error']);
          expect(
            repo.radiusKm,
            isNull,
            reason: 'repository tidak boleh dipanggil',
          );
        } else {
          expect(error, isA<_StopAfterRecording>(), reason: c.file);
          expect(repo.radiusKm, expected['radius_km']);
        }
      });
    }
  });

  group('paritas radar_geocode (GeocodeAddress)', () {
    for (final c in loadParityCases('radar_geocode')) {
      test('${c.file}: ${c.description}', () async {
        final i = c.input as Map<String, dynamic>;
        final expected = c.expected as Map<String, dynamic>;
        final repo = _RecordingRadarRepository();
        final uc = FindNearbyFacilitiesUseCase(repo);

        final error = await _errorOf(
          () => uc.geocodeAddress(i['query'] as String),
        );

        if (expected.containsKey('error')) {
          expect(error, isA<RadarValidationException>(), reason: c.file);
          expect(error.toString(), expected['error']);
          expect(repo.geocodeQuery, isNull);
        } else {
          expect(error, isA<_StopAfterRecording>(), reason: c.file);
          expect(repo.geocodeQuery, expected['ok']);
        }
      });
    }
  });
}
