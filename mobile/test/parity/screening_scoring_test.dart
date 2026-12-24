// Paritas algoritma penilaian tes Deteksi Dini terhadap kontrak web
// (web/tests/contract/parity/screening-scoring.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/color_plate_generator.dart';
import 'package:healty_mobile/domain/services/hearing_screening_service.dart';
import 'package:healty_mobile/domain/services/motor_assessment_service.dart';
import 'package:healty_mobile/domain/services/thi_questionnaire.dart';
import 'package:healty_mobile/domain/services/visual_acuity_staircase.dart';

import 'parity_fixtures.dart';

double _r6(num x) => (x * 1e6).round() / 1e6;
List<int> _ints(Object? v) =>
    (v as List).map((e) => (e as num).toInt()).toList();

Map<String, dynamic> _plate(ColorPlate p) => {
  'digit': p.digit,
  'kind': p.kind.name,
  'dots': p.dots.length,
  'head': [
    for (final d in p.dots.take(3)) [_r6(d.x), _r6(d.y), _r6(d.r), d.rgb],
  ],
  'rgb_sum': p.dots.fold<int>(0, (s, d) => s + d.rgb),
};

List<int?> _colorAnswers(List<ColorPlate> plates, String mode) {
  var testSeen = 0;
  return [
    for (final p in plates)
      () {
        if (mode == 'none') return null;
        if (mode == 'miss_control' && p.kind == PlateKind.control) {
          return p.digit == 2 ? 3 : 2;
        }
        if (p.kind != PlateKind.control) {
          testSeen += 1;
          if (mode == 'miss_test' && testSeen % 2 == 0) return null;
          if (mode == 'miss_one' && testSeen == 1) return p.digit == 2 ? 3 : 2;
        }
        return p.digit;
      }(),
  ];
}

final _features = <String, Map<String, dynamic> Function(Map<String, dynamic>)>{
  'thi_scoring': (i) {
    final answers = (i['answers'] as Map).map(
      (k, v) => MapEntry(int.parse(k as String), (v as num).toInt()),
    );
    final e = evaluateThi25(answers);
    return {
      'total': e.totalScore,
      'functional': e.functionalScore,
      'emotional': e.emotionalScore,
      'catastrophic': e.catastrophicScore,
      'grade': e.grade,
      'label': e.gradeLabel,
      'summary': e.summary,
    };
  },
  'visual_acuity_logmar': (i) {
    final logmar = (i['logmar'] as num).toDouble();
    return {
      'snellen': logMarToSnellenMetric(logmar),
      'indicative': classifyLogMarIndicative(logmar),
    };
  },
  'color_plate_session': (i) {
    final seed = i['seed'] as int;
    final plates = i['extended'] as bool
        ? buildExtendedColorSession(seed)
        : buildColorSession(seed);
    return {'plates': plates.map(_plate).toList()};
  },
  'color_digit_choices': (i) => {
    'choices': buildColorDigitChoices(i['digit'] as int, i['seed'] as int),
  },
  'color_session_score': (i) {
    final plates = buildExtendedColorSession(i['seed'] as int);
    final s = scoreColorSession(
      plates,
      _colorAnswers(plates, i['answers'] as String),
    );
    return {
      'testCorrect': s.testCorrect,
      'testTotal': s.testTotal,
      'controlPassed': s.controlPassed,
      'controlCorrect': s.controlCorrect,
      'controlTotal': s.controlTotal,
      'protanCorrect': s.protanCorrect,
      'protanTotal': s.protanTotal,
      'deutanCorrect': s.deutanCorrect,
      'deutanTotal': s.deutanTotal,
      'tritanCorrect': s.tritanCorrect,
      'tritanTotal': s.tritanTotal,
      'outcome': s.outcome,
      'platesTotal': s.testTotal + s.controlTotal,
      'platesCorrect': s.testCorrect + s.controlCorrect,
    };
  },
  'motor_spiral': (i) {
    final points = [
      for (final p in i['points'] as List)
        SpiralPoint(
          x: ((p as Map)['x'] as num).toDouble(),
          y: (p['y'] as num).toDouble(),
          timestampMs: (p['timestampMs'] as num).toInt(),
        ),
    ];
    final s = analyzeArchimedesSpiral(
      points: points,
      centerX: 200,
      centerY: 200,
    );
    return {
      'mean': _r6(s.meanRadialErrorPx),
      'rms': _r6(s.rmsRadialErrorPx),
      'max': _r6(s.maxRadialErrorPx),
      'duration': s.durationMs,
      'speed': _r6(s.meanSpeedPxPerSec),
      'speed_cv': _r6(s.speedCvPct),
      'tremor_hz': _r6(s.dominantTremorHz),
      'tremor_ratio': _r6(s.tremorBandRatio),
      'errors': s.pointErrorsPx.length,
      'errors_head': s.pointErrorsPx.take(5).map(_r6).toList(),
    };
  },
  'motor_tapping': (i) {
    final s = analyzeFingerTapping(
      _ints(i['taps']),
      durationSec: i['duration'] as int,
    );
    return {
      'total': s.totalTaps,
      'hz': _r6(s.frequencyHz),
      'mean_iti': _r6(s.meanItiMs),
      'iti_cv': _r6(s.itiCvPct),
      'fatigue': _r6(s.fatigueRatio),
      'slope': _r6(s.fatigueSlopePerBin),
      'hesitations': s.hesitationCount,
      'bins': s.binCounts5,
    };
  },
  'motor_asymmetry': (i) => {
    'pct': computeAsymmetryPct(
      (i['right'] as num).toDouble(),
      (i['left'] as num).toDouble(),
    ),
  },
  'hearing_outcome': (i) => {
    'text': summarizeHearingOutcome(
      rightHeardHz: _ints(i['right']),
      leftHeardHz: _ints(i['left']),
      asymmetricAlert: i['asym'] as bool,
    ),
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
