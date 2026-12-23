// Paritas aturan klinis log kesehatan terhadap kontrak yang direkam dari web
// (web/tests/contract/parity/health-logs.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/anthropometry.dart';
import 'package:healty_mobile/domain/services/blood_pressure_log.dart';
import 'package:healty_mobile/domain/services/fetal_movement.dart';
import 'package:healty_mobile/domain/services/glucose_log.dart';

import 'parity_fixtures.dart';

String _snake(String camel) =>
    camel.replaceAllMapped(RegExp('[A-Z]'), (m) => '_${m[0]!.toLowerCase()}');

GlucoseContext _ctx(String key) =>
    GlucoseContext.values.firstWhere((c) => c.key == key);

void main() {
  group('paritas bp_classification', () {
    for (final c in loadParityCases('bp_classification')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final r = classifyBloodPressure(
          i['systolic'] as int,
          i['diastolic'] as int,
        );
        expect({
          'band': r.band.key,
          'status': r.status.name,
          'is_crisis': r.isCrisis,
          'label': r.label,
          'summary': r.summary,
        }, c.expected);
      });
    }
  });

  group('paritas bp_series', () {
    for (final c in loadParityCases('bp_series')) {
      test('${c.file}: ${c.description}', () {
        final readings = [
          for (final r in (c.input as Map<String, dynamic>)['readings'] as List)
            (systolic: r['systolic'] as int, diastolic: r['diastolic'] as int),
        ];
        final s = summarizeBpSeries(readings);
        expect({
          'count': s.count,
          'avg_systolic': s.avgSystolic,
          'avg_diastolic': s.avgDiastolic,
          'band': s.classification?.band.key,
        }, c.expected);
      });
    }
  });

  group('paritas glucose_classification', () {
    for (final c in loadParityCases('glucose_classification')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final r = classifyGlucose(
          _ctx(i['context'] as String),
          (i['value'] as num).toDouble(),
        );
        expect({
          'band': _snake(r.band.name),
          'status': r.status.name,
          'is_hypoglycemia': r.isHypoglycemia,
          'label': r.label,
          'summary': r.summary,
        }, c.expected);
      });
    }
  });

  group('paritas anthropometry', () {
    for (final c in loadParityCases('anthropometry')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final sex = switch (i['sex']) {
          'male' => BiologicalSex.male,
          'female' => BiologicalSex.female,
          _ => null,
        };
        final r = evaluateAnthropometry(
          weightKg: (i['weight_kg'] as num).toDouble(),
          heightCm: (i['height_cm'] as num).toDouble(),
          waistCm: (i['waist_cm'] as num?)?.toDouble(),
          sex: sex,
        );
        final expected = Map<String, dynamic>.from(c.expected as Map);
        expect(r.bmi, (expected.remove('bmi') as num).toDouble());
        expect({
          'category': r.category.name,
          'category_label': r.categoryLabel,
          'central_obesity': r.centralObesity,
          'status': r.status.name,
          'summary': r.summary,
        }, expected);
      });
    }
  });

  group('paritas fetal_movement', () {
    for (final c in loadParityCases('fetal_movement')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final e = evaluateFetalSession(
          kickCount: i['kick_count'] as int,
          elapsedSeconds: i['elapsed_seconds'] as int,
          stoppedByUser: i['stopped_by_user'] as bool,
        );
        expect({
          'status': _snake(e.status.name),
          'finished': e.finished,
          'severity': e.severity.name,
          'title': e.title,
          'interpretation': e.interpretation,
          'clock': formatClock(i['elapsed_seconds'] as int),
        }, c.expected);
      });
    }
  });
}
