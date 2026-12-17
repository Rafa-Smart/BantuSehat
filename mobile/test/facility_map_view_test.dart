import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/facility_entity.dart';
import 'package:healty_mobile/presentation/widgets/facility_map_view.dart';

class _TestHttpOverrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) {
    return super.createHttpClient(context)
      ..badCertificateCallback = (cert, host, port) => true;
  }
}

HealthcareFacilityEntity _f(
  String id, {
  bool emergency = false,
  bool verified = false,
  String type = 'Klinik',
}) => HealthcareFacilityEntity(
  id: id,
  name: 'F$id',
  facilityType: type,
  address: 'Jl. Test',
  latitude: -6.2088 + (int.parse(id) - 1) * 0.0002,
  longitude: 106.8456 + (int.parse(id) - 1) * 0.0002,
  distanceKm: 0.2,
  isOpen24h: emergency,
  hasEmergency: emergency,
  source: verified
      ? 'Terverifikasi Kemenkes; https://data.kemkes.go.id/facilities/1'
      : 'OpenStreetMap (data komunitas)',
);

void main() {
  setUpAll(() {
    HttpOverrides.global = _TestHttpOverrides();
  });

  testWidgets(
    'radius changes the circle and zooms out around the same center',
    (tester) async {
      Widget radar(double radius) => MaterialApp(
        home: Scaffold(
          body: FacilityMapView(
            userLatitude: -6.9175,
            userLongitude: 107.6191,
            radiusKm: radius,
            facilities: const [],
            onFacilityTap: (_) {},
          ),
        ),
      );

      await tester.pumpWidget(radar(5));
      await tester.pump();
      final map = tester.widget<FlutterMap>(find.byType(FlutterMap));
      final narrowZoom = map.mapController!.camera.zoom;
      expect(
        tester
            .widget<CircleLayer>(find.byType(CircleLayer))
            .circles
            .single
            .radius,
        5000,
      );

      await tester.pumpWidget(radar(10));
      await tester.pump();
      expect(map.mapController!.camera.zoom, lessThan(narrowZoom));
      expect(
        tester
            .widget<CircleLayer>(find.byType(CircleLayer))
            .circles
            .single
            .radius,
        10000,
      );
    },
  );

  testWidgets('FacilityMapView merender FlutterMap dan komponen markers', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1080, 1920);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    final facilities = [
      _f('1'),
      _f('2', emergency: true),
      _f('3', type: 'Apotek'),
    ];
    HealthcareFacilityEntity? tapped;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: FacilityMapView(
            userLatitude: -6.2088,
            userLongitude: 106.8456,
            facilities: facilities,
            onFacilityTap: (f) => tapped = f,
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.byType(FlutterMap), findsOneWidget);
    expect(find.byType(MarkerLayer), findsOneWidget);

    final markerFinder = find.byKey(const ValueKey('facility-marker-tap-3'));
    if (markerFinder.evaluate().isNotEmpty) {
      await tester.tap(markerFinder, warnIfMissed: false);
      expect(tapped?.id, '3');
    }
  });

  test('colorFor membedakan IGD, apotek, dan faskes lain', () {
    final er = FacilityMapView.colorFor(
      _f('1', emergency: true, verified: true),
    );
    final pharmacy = FacilityMapView.colorFor(_f('2', type: 'Apotek'));
    final other = FacilityMapView.colorFor(_f('3'));
    expect({er, pharmacy, other}.length, 3);
    expect(FacilityMapView.colorFor(_f('4', emergency: true)), other);
  });
}
