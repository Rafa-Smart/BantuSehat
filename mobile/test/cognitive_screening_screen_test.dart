import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/cognitive_screening_service.dart';

void main() {
  test(
    'computeMedianMs and countReactionLapses compute deterministic results',
    () {
      expect(computeMedianMs([240, 310, 520, 290]), 300);
      expect(countReactionLapses([240, 500, 520, 290]), 2);
    },
  );

  test(
    'summarizeStroop computes congruent/incongruent medians and accuracy',
    () {
      final s = summarizeStroop(
        neutralRtsMs: [280, 320, 360],
        congruentRtsMs: [300, 400, 500],
        incongruentRtsMs: [600, 700, 800],
        correctCount: 7,
        totalTrials: 8,
      );
      expect(s.neutralMedianMs, 320);
      expect(s.congruentMedianMs, 400);
      expect(s.incongruentMedianMs, 700);
      expect(s.interferenceMs, 300);
      expect(s.accuracyPct, 88);
    },
  );
}
