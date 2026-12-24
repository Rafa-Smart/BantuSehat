// Paritas penilaian tugas kognitif terhadap kontrak web
// (web/tests/contract/parity/cognitive-scoring.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/cognitive_screening_service.dart';
import 'package:healty_mobile/domain/services/cognitive_task_scoring.dart';

import 'parity_fixtures.dart';

const _targets = ['Meja', 'Melati', 'Sepeda', 'Biru', 'Dokter'];
List<int> _ints(Object? v) =>
    (v as List).map((e) => (e as num).toInt()).toList();

final _features = <String, Map<String, dynamic> Function(Map<String, dynamic>)>{
  'cognitive_pvt': (i) {
    final s = scorePvt(_ints(i['samples']), i['false_starts'] as int);
    return {'median': s.median, 'iqr': s.iqr, 'lapses': s.lapses, 'rel': s.rel};
  },
  'cognitive_median_iqr': (i) => {
    'median': computeMedianMs(_ints(i['samples'])),
    'iqr': computeIqrMs(_ints(i['samples'])),
  },
  'cognitive_recall': (i) {
    final s = scoreRecall(
      _targets,
      i['free'] as String,
      (i['picked'] as List).cast<String>(),
      i['math'] as int,
    );
    return {
      'freeHits': s.freeHits,
      'recogHits': s.recogHits,
      'falseAlarms': s.falseAlarms,
      'netRecognition': s.netRecognition,
      'best': s.best,
      'rel': s.rel,
    };
  },
  'cognitive_trail': (i) {
    final elapsed = trailElapsedMs(i['now'] as int, i['start'] as int);
    final s = scoreTrailMaking(
      elapsed,
      isPartB: i['part_b'] as bool,
      lastTmtAMs: i['last_a'] as int?,
      errors: i['errors'] as int,
    );
    return {
      'elapsed': elapsed,
      'ratioBA': s.ratioBA,
      'rel': s.rel,
      'tmtNormal': s.tmtNormal,
    };
  },
  'cognitive_sdmt': (i) {
    final s = scoreSdmt(i['correct'] as int, i['attempts'] as int);
    return {
      'acc': s.acc,
      'rel': s.rel,
      'segments': _ints(i['remaining']).map(sdmtSegmentIndex).toList(),
    };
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
