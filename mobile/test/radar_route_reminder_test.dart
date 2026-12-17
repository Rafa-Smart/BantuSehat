import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/facility_entity.dart';
import 'package:healty_mobile/domain/services/app_route_mapper.dart';

HealthcareFacilityEntity _facility({
  String? gmapsUrl,
  double lat = -6.2,
  double lon = 106.8,
}) => HealthcareFacilityEntity(
  id: 'f1',
  name: 'Puskesmas Menteng',
  facilityType: 'Puskesmas',
  address: 'Jakarta Pusat',
  latitude: lat,
  longitude: lon,
  distanceKm: 1.2,
  gmapsUrl: gmapsUrl,
  isOpen24h: true,
  hasEmergency: false,
);

void main() {
  test('rute memakai URL backend bila tersedia', () {
    final f = _facility(gmapsUrl: 'https://maps.example/route/1');
    expect(f.routeUrl, 'https://maps.example/route/1');
  });

  test('tanpa URL backend, rute dibuat dari koordinat seperti web', () {
    final f = _facility();
    expect(
      f.routeUrl,
      'https://www.google.com/maps/search/?api=1&query=Puskesmas%20Menteng+-6.2,106.8',
    );
  });

  test('tanpa koordinat dan tanpa URL, rute tidak tersedia', () {
    final f = _facility(lat: 0, lon: 0);
    expect(f.routeUrl, isNull);
  });

  test('deep link /app/pengingat membawa nama dan dosis obat', () {
    final dest = appDestinationFromHref(
      '/app/pengingat?title=Paracetamol&dosage=3x1%20tablet',
    );
    expect(dest.section, AppSection.reminders);
    expect(dest.reminderTitle, 'Paracetamol');
    expect(dest.reminderDosage, '3x1 tablet');
  });
}
