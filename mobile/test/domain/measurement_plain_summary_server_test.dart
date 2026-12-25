import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/health_measurement_entity.dart';
import 'package:healty_mobile/domain/services/early_detection/measurement_plain_summary.dart';

void main() {
  test('memakai arti dari backend untuk alat apa pun', () {
    final m = HealthMeasurementEntity.fromJson({
      'id': '1', 'instrument_id': 'heart_rate_ppg', 'source_type': 'camera_ppg',
      'measured_at': '2026-12-20T07:00:00Z', 'quality_status': 'good', 'result': {'bpm': 112},
      'interpretation': {
        'title': 'Detak Jantung (kamera)', 'result': 'Detak jantung 112 kali per menit.',
        'meaning': 'Di atas rentang istirahat normal.', 'next_step': 'Ukur ulang saat tenang.', 'level': 'perhatian',
      },
    });
    final s = plainSummaryFor(m);
    expect(s.headline, 'Detak jantung 112 kali per menit.');
    expect(s.nextStep, 'Ukur ulang saat tenang.');
  });

  test('tanpa interpretasi memakai aturan lokal', () {
    final m = HealthMeasurementEntity.fromJson({
      'id': '2', 'instrument_id': 'blood_pressure_log', 'source_type': 'manual',
      'measured_at': '2026-12-20T07:00:00Z', 'quality_status': 'manual',
      'result': {'systolic_mmhg': 120, 'diastolic_mmhg': 80},
    });
    expect(m.interpretation, isNull);
    expect(plainSummaryFor(m).headline, contains('120/80'));
  });
}
