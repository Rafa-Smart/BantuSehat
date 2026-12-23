// Pure Dart adaptive 1-up 2-down staircase engine for non-diagnostic visual acuity screening.
// Not the validated Peek Acuity application or the ETDRS chart.

import 'dart:math' as math;

const visualAcuityLogMarLadder = <double>[
  1.0,
  0.9,
  0.8,
  0.7,
  0.6,
  0.5,
  0.4,
  0.3,
  0.2,
  0.1,
  0.0,
  -0.1,
];

class VisualAcuityTrialRecord {
  final double logMar;
  final String expectedDirection;
  final String? responseDirection; // null means "unsure / blurry"
  final bool correct;

  const VisualAcuityTrialRecord({
    required this.logMar,
    required this.expectedDirection,
    required this.responseDirection,
    required this.correct,
  });
}

class VisualAcuityEyeSummary {
  final double estimatedLogMar;
  final String snellenEquivalent;
  final String
  whoIndicativeBand; // normal | mild_reduction | significant_reduction
  final int trials;
  final int correct;
  final int unsureCount;
  final int reversals;
  final String reliabilityGrade; // high | medium | low

  const VisualAcuityEyeSummary({
    required this.estimatedLogMar,
    required this.snellenEquivalent,
    required this.whoIndicativeBand,
    required this.trials,
    required this.correct,
    required this.unsureCount,
    required this.reversals,
    required this.reliabilityGrade,
  });
}

class VisualAcuityStaircase {
  static const int maxTrials = 24;
  static const int targetReversals = 4;

  int _levelIndex = 2; // Starts at 0.8 logMAR (clear warm-up)
  bool _coarsePhase = true;
  int _consecutiveCorrect = 0;
  int _lastStepDirection = 0; // +1 harder (smaller), -1 easier (larger)
  int _floorErrors = 0;
  int _ceilingPasses = 0;
  final List<double> _reversalLogMars = [];
  final List<VisualAcuityTrialRecord> _history = [];
  bool _finished = false;

  double get currentLogMar => visualAcuityLogMarLadder[_levelIndex];
  int get levelIndex => _levelIndex;
  int get trialCount => _history.length;
  int get reversalCount => _reversalLogMars.length;
  bool get isFinished => _finished;
  List<VisualAcuityTrialRecord> get history => List.unmodifiable(_history);

  double get progressFraction {
    if (_finished) return 1.0;
    final byRev = _reversalLogMars.length / targetReversals;
    final byTrial = _history.length / 16.0;
    return math.max(byRev, byTrial).clamp(0.05, 0.95);
  }

  void recordResponse({
    required String expectedDirection,
    required String? responseDirection,
  }) {
    if (_finished) return;
    final correct =
        responseDirection != null && responseDirection == expectedDirection;
    final shownLogMar = currentLogMar;
    _history.add(
      VisualAcuityTrialRecord(
        logMar: shownLogMar,
        expectedDirection: expectedDirection,
        responseDirection: responseDirection,
        correct: correct,
      ),
    );

    if (correct) {
      _consecutiveCorrect++;
      _floorErrors = 0;
      if (_levelIndex == visualAcuityLogMarLadder.length - 1) {
        _ceilingPasses++;
        if (_ceilingPasses >= 2) {
          _finished = true;
          return;
        }
      }

      if (_coarsePhase) {
        _moveLevel(2);
      } else if (_consecutiveCorrect >= 2) {
        _consecutiveCorrect = 0;
        _moveLevel(1);
      }
    } else {
      _coarsePhase = false;
      _consecutiveCorrect = 0;
      _ceilingPasses = 0;
      if (_levelIndex == 0) {
        _floorErrors++;
        if (_floorErrors >= 2) {
          _finished = true;
          return;
        }
      } else {
        _moveLevel(-1);
      }
    }

    if (_reversalLogMars.length >= targetReversals ||
        _history.length >= maxTrials) {
      _finished = true;
    }
  }

  void _moveLevel(int delta) {
    final stepDir = delta > 0 ? 1 : -1;
    if (_lastStepDirection != 0 && stepDir != _lastStepDirection) {
      _reversalLogMars.add(currentLogMar);
    }
    _lastStepDirection = stepDir;
    _levelIndex = (_levelIndex + delta).clamp(
      0,
      visualAcuityLogMarLadder.length - 1,
    );
  }

  VisualAcuityEyeSummary summarize() {
    final correctCount = _history.where((t) => t.correct).length;
    final unsureCount = _history
        .where((t) => t.responseDirection == null)
        .length;

    double estLogMar;
    if (_ceilingPasses >= 2) {
      estLogMar = visualAcuityLogMarLadder.last;
    } else if (_floorErrors >= 2) {
      estLogMar = visualAcuityLogMarLadder.first;
    } else if (_reversalLogMars.isNotEmpty) {
      final takeCount = math.min(4, _reversalLogMars.length);
      final recent = _reversalLogMars.sublist(
        _reversalLogMars.length - takeCount,
      );
      estLogMar = recent.reduce((a, b) => a + b) / recent.length;
    } else {
      estLogMar = currentLogMar;
    }
    estLogMar = double.parse(estLogMar.clamp(-0.1, 1.0).toStringAsFixed(2));

    final band = classifyLogMarIndicative(estLogMar);
    final reliability =
        (_reversalLogMars.length >= 3 ||
            _ceilingPasses >= 2 ||
            _floorErrors >= 2)
        ? 'high'
        : (_history.length >= 8 ? 'medium' : 'low');

    return VisualAcuityEyeSummary(
      estimatedLogMar: estLogMar,
      snellenEquivalent: logMarToSnellenMetric(estLogMar),
      whoIndicativeBand: band,
      trials: _history.length,
      correct: correctCount,
      unsureCount: unsureCount,
      reversals: _reversalLogMars.length,
      reliabilityGrade: reliability,
    );
  }
}

String logMarToSnellenMetric(double logMar) {
  final denom = 6.0 * math.pow(10, logMar);
  if (denom < 5.4) return '6/4.8';
  if (denom < 6.7) return '6/6';
  if (denom < 8.5) return '6/7.5';
  if (denom < 10.7) return '6/9.5';
  if (denom < 13.5) return '6/12';
  if (denom < 17.0) return '6/15';
  if (denom < 21.5) return '6/19';
  if (denom < 27.0) return '6/24';
  if (denom < 34.0) return '6/30';
  if (denom < 43.0) return '6/38';
  if (denom < 54.0) return '6/48';
  return '6/60';
}

String classifyLogMarIndicative(double logMar) {
  // WHO ICD-11 (2018): mild impairment is worse than 6/12 (0.30 logMAR) up to 6/18 (0.48);
  // worse than 6/18 is moderate or more severe.
  if (logMar < 0.30) return 'normal';
  if (logMar < 0.48) return 'mild_reduction';
  return 'significant_reduction';
}
