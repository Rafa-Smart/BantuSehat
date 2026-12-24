import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/health_measurement_entity.dart';
import 'package:healty_mobile/domain/services/early_detection/measurement_plain_summary.dart';

HealthMeasurementEntity _measurement(
  String instrumentId,
  Map<String, dynamic> result, {
  String quality = 'manual',
}) => HealthMeasurementEntity(
  id: 'm-1',
  instrumentId: instrumentId,
  sourceType: 'manual',
  measuredAt: DateTime(2026, 12, 17, 8, 30),
  qualityStatus: quality,
  result: result,
);

void main() {
  test('tekanan darah ditulis sebagai nilai dan arti yang mudah dipahami', () {
    final s = plainSummaryFor(
      _measurement('blood_pressure_log', {
        'systolic_mmhg': 118,
        'diastolic_mmhg': 78,
      }),
    );
    expect(s.headline, 'Tekanan darah 118/78 mmHg');
    expect(s.meaning, isNotEmpty);
  });

  test('tekanan darah krisis mengarahkan pasien ke layanan darurat', () {
    final s = plainSummaryFor(
      _measurement('blood_pressure_log', {
        'systolic_mmhg': 190,
        'diastolic_mmhg': 125,
      }),
    );
    expect(s.nextStep, contains('darurat'));
  });

  test('HbA1c memakai satuan persen', () {
    final s = plainSummaryFor(
      _measurement('glucose_log', {'context': 'hba1c', 'hba1c_pct': 6.8}),
    );
    expect(s.headline, 'HbA1c 6.8%');
    expect(s.meaning, contains('Diabetes'));
  });

  test('IMT diterjemahkan ke kategori berat badan', () {
    final s = plainSummaryFor(
      _measurement('anthropometry', {'bmi': 27.4, 'category': 'overweight'}),
    );
    expect(s.headline, 'Indeks berat badan (IMT) 27.4');
    expect(s.meaning, 'Berat badan berlebih');
  });

  test(
    'instrumen lain memakai ringkasan umum yang tidak menyebut diagnosis',
    () {
      final s = plainSummaryFor(
        _measurement('color_vision', {'score': 3}, quality: 'indicative'),
      );
      expect(s.meaning, contains('bukan diagnosis'));
    },
  );

  test('nilai yang tidak lengkap jatuh ke ringkasan umum', () {
    final s = plainSummaryFor(
      _measurement('blood_pressure_log', {'systolic_mmhg': 'x'}),
    );
    expect(s.headline, 'Hasil pengukuran mandiri');
  });
}
