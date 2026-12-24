// Paritas stimulus tes ber-seed terhadap kontrak web
// (web/tests/contract/parity/screening-stimuli.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/cognitive_screening_service.dart';
import 'package:healty_mobile/domain/services/digits_in_noise_service.dart';
import 'package:healty_mobile/domain/services/vision_suite_service.dart';

import 'parity_fixtures.dart';

double _r6(num x) => (x * 1e6).round() / 1e6;

/// Nama enum Dart (camelCase) → nilai web (snake_case).
String _snake(Enum e) =>
    e.name.replaceAllMapped(RegExp('[A-Z]'), (m) => '_${m[0]!.toLowerCase()}');

final _features = <String, Map<String, dynamic> Function(Map<String, dynamic>)>{
  'din_triplets': (i) {
    final s = DigitsInNoiseSession(seed: i['seed'] as int);
    final out = <String>[];
    for (var k = 0; k < DigitsInNoiseSession.totalTrials; k++) {
      out.add(s.currentTriplet);
      s.submitResponse(s.currentTriplet);
    }
    return {'triplets': out};
  },
  'trail_nodes': (i) => {
    'nodes': [
      for (final n in generateSpatialTrailNodes([
        for (var k = 0; k < (i['count'] as int); k++) '${k + 1}',
      ], i['seed'] as int))
        [n.label, _r6(n.nx), _r6(n.ny)],
    ],
  },
  'stroop_trials': (i) => {
    'trials': [
      for (final t in buildStroopTrials(
        seed: i['seed'] as int,
        perCondition: 8,
      ))
        [t.condition.name, t.displayWord, t.inkIndex],
    ],
  },
  'digit_span_sequence': (i) {
    final e = DigitSpanEngine(seed: i['seed'] as int);
    final seen = <String>[];
    for (var k = 0; k < 6 && !e.finished; k++) {
      seen.add(e.currentSequence);
      e.submit(e.expectedAnswer);
    }
    return {'sequences': seen};
  },
  'contrast_letter_choices': (i) => {
    'choices': buildContrastLetterChoices(
      i['target'] as String,
      i['seed'] as int,
    ),
  },
  'jaeger_choices': (i) {
    final passage = jaegerPassages[i['level'] as int];
    return {
      'choices': passage == null
          ? <String>[]
          : buildJaegerChoices(passage, i['seed'] as int),
    };
  },
  'visual_field_schedule': (i) => {
    'items': [
      for (final t in buildVisualFieldSchedule(i['seed'] as int))
        [
          _snake(t.kind),
          t.quadrant == null ? null : _snake(t.quadrant!),
          t.outerRing,
          t.dimStimulus,
          t.delayMs,
        ],
    ],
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
