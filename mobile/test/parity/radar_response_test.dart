// Paritas pemetaan respons Radar terhadap kontrak web
// (web/tests/contract/parity/radar-response.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/radar_nearby_mapper.dart';
import 'package:healty_mobile/data/mappers/trusted_medicine_mapper.dart';
import 'package:healty_mobile/domain/entities/facility_entity.dart';
import 'package:healty_mobile/domain/entities/medicine_entity.dart';

import 'parity_fixtures.dart';

final _now = DateTime.parse('2026-12-22T12:00:00.000Z');

Map<String, dynamic> _facility(HealthcareFacilityEntity f) => {
  'id': f.id,
  'name': f.name,
  'type': f.facilityType,
  'address': f.address,
  'latitude': f.latitude,
  'longitude': f.longitude,
  'distance_km': f.distanceKm,
  'open_24h': f.isOpen24h,
  'emergency': f.hasEmergency,
  'phone': f.phone,
  'maps_url': f.gmapsUrl,
  'source': f.source,
};

Map<String, dynamic> _medicine(MedicineEntity m) => {
  'id': m.id,
  'generic_name': m.genericName,
  'brand_names': m.brandNames,
  'drug_class': m.drugClass.name,
  'rx': m.isPrescriptionRequired,
  'online': m.canPurchaseOnline,
  'registration': m.bpomRegistrationNumber,
  'source_url': m.sourceUrl,
  'verified_at': m.verifiedAt,
  'expires': m.registrationExpiresAt,
  'warnings': m.warnings,
};

Map<String, dynamic> _nearby(Map<String, dynamic> i) {
  try {
    final r = mapRadarNearbyResponse(
      i['response'],
      latitude: -6.9175,
      longitude: 107.6191,
      radiusKm: 5,
      now: _now,
    );
    return {
      'facilities': r.facilities.map(_facility).toList(),
      'emergency_id': r.emergencyFacility?.id,
      'medicines': r.recommendedMedicines.map(_medicine).toList(),
      'warnings': r.dataWarnings,
    };
  } on FormatException catch (e) {
    return {'error': e.message};
  }
}

final _features = <String, Map<String, dynamic> Function(Map<String, dynamic>)>{
  'radar_nearby_response': _nearby,
  'trusted_medicine': (i) {
    final m = mapTrustedMedicine(i['row'], now: _now);
    return {'medicine': m == null ? null : _medicine(m)};
  },
};

void main() {
  for (final entry in _features.entries) {
    group('paritas ${entry.key}', () {
      for (final c in loadParityCases(entry.key)) {
        test('${c.file}: ${c.description}', () {
          expect(
            entry.value(Map<String, dynamic>.from(c.input as Map)),
            c.expected,
          );
        });
      }
    });
  }
}
