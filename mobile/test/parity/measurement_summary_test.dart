// Paritas ringkasan bahasa awam Deteksi Dini terhadap kontrak web
// (web/tests/contract/parity/measurement-summary.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/health_measurement_entity.dart';
import 'package:healty_mobile/domain/services/early_detection/measurement_plain_summary.dart';

import 'parity_fixtures.dart';

void main() {
  group('paritas measurement_plain_summary', () {
    for (final c in loadParityCases('measurement_plain_summary')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final s = plainSummaryFor(
          HealthMeasurementEntity(
            id: 'm',
            instrumentId: i['instrument_id'] as String,
            sourceType: 'self_report',
            measuredAt: DateTime(2026, 12, 22, 12),
            qualityStatus: i['quality_status'] as String,
            result: Map<String, dynamic>.from(i['result'] as Map),
          ),
        );
        expect({
          'headline': s.headline,
          'meaning': s.meaning,
          'next_step': s.nextStep,
        }, c.expected);
      });
    }
  });
}
