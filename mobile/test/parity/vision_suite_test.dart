// Paritas ringkasan vision suite terhadap kontrak web
// (web/tests/contract/parity/vision-suite.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/vision_suite_service.dart';

import 'parity_fixtures.dart';

double _r6(num x) => (x * 1e6).round() / 1e6;

VisionQuadrant _quadrant(String v) => switch (v) {
  'upper_left' => VisionQuadrant.upperLeft,
  'upper_right' => VisionQuadrant.upperRight,
  'lower_left' => VisionQuadrant.lowerLeft,
  _ => VisionQuadrant.lowerRight,
};

final _features = <String, Map<String, dynamic> Function(Map<String, dynamic>)>{
  'contrast_pelli_robson': (i) => {
    'log_cs': computePelliRobsonLogCs(
      (i['triplets'] as List).map((e) => (e as num).toInt()).toList(),
    ),
  },
  'contrast_gray_channel': (i) => {
    'gray': contrastGrayChannel((i['log_cs'] as num).toDouble()),
  },
  'amsler_summary': (i) {
    final marks = (i['marks'] as Map).map(
      (k, v) =>
          MapEntry(k as String, AmslerMarkType.values.byName(v as String)),
    );
    final grid = i['grid'] as int?;
    final s = grid == null
        ? summarizeAmslerGrid(marks)
        : summarizeAmslerGrid(marks, gridSize: grid);
    return {
      'normal': s.isNormal,
      'count': s.markedCount,
      'pct': s.affectedPct,
      'by_type': s.marksByType,
      'by_quadrant': s.marksByQuadrant,
    };
  },
  'jaeger_font_size': (i) => {
    'px': _r6(
      jaegerFontSizeDp(i['level'] as int, (i['ppm'] as num).toDouble()),
    ),
  },
  'duochrome_summary': (i) {
    final s = summarizeDuochromeTrials((i['prefs'] as List).cast<String>());
    return {
      'preference': s.preference,
      'consistent': s.consistent,
      'agreementCount': s.agreementCount,
    };
  },
  'visual_field_summary': (i) {
    final s = summarizeVisualField(
      trials: [
        for (final t in i['trials'] as List)
          (
            quadrant: _quadrant((t as Map)['quadrant'] as String),
            seen: t['seen'] as bool,
            rtMs: t['rtMs'] as int?,
          ),
      ],
      falsePositives: i['fp'] as int,
      fixationLosses: i['fix'] as int,
    );
    return {
      'totalTrials': s.totalStimuli,
      'missedCount': s.missedCount,
      'missedByQuadrant': s.missedByQuadrant,
      'seenRatioByQuadrant': s.seenRatioByQuadrant,
      'medianRtMs': s.medianRtMs,
      'falsePositives': s.falsePositives,
      'fixationLosses': s.fixationLosses,
      'reliabilityGrade': s.reliabilityGrade,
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
