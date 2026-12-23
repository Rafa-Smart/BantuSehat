// Pure-Dart adaptive Digits-in-Noise (DIN) screening engine inspired by WHO hearWHO.
// Uses 12 spoken Indonesian 3-digit triplets with 1-up 1-down adaptive relative SNR (+6 to -12 dB).
// Uncalibrated (calibrated: false) — indicative self-screening only.

import 'dart:math' as math;

const indonesianDigitWords = <int, String>{
  0: 'nol',
  1: 'satu',
  2: 'dua',
  3: 'tiga',
  4: 'empat',
  5: 'lima',
  6: 'enam',
  7: 'tujuh',
  8: 'delapan',
  9: 'sembilan',
};

class DinTrialRecord {
  final int trialNumber;
  final String targetTriplet;
  final String enteredTriplet;
  final double snrRelDb;
  final bool correct;

  const DinTrialRecord({
    required this.trialNumber,
    required this.targetTriplet,
    required this.enteredTriplet,
    required this.snrRelDb,
    required this.correct,
  });
}

class DinSummary {
  final double srtRelDb;
  final int indicativeScore0To100;
  final int trials;
  final int correctTriplets;
  final String band; // good | monitor | refer_indicative
  final List<double> snrTrajectory;

  const DinSummary({
    required this.srtRelDb,
    required this.indicativeScore0To100,
    required this.trials,
    required this.correctTriplets,
    required this.band,
    required this.snrTrajectory,
  });
}

class DigitsInNoiseSession {
  static const int totalTrials = 12;
  static const double minSnrDb = -12.0;
  static const double maxSnrDb = 6.0;
  static const double stepDb = 2.0;

  final List<String> _triplets;
  int _index = 0;
  double _currentSnrDb = 2.0;
  final List<DinTrialRecord> _records = [];

  DigitsInNoiseSession({int seed = 101}) : _triplets = _generateTriplets(seed);

  static List<String> _generateTriplets(int seed) {
    final rng = math.Random(seed);
    final out = <String>[];
    for (var i = 0; i < totalTrials; i++) {
      final a = rng.nextInt(10);
      var b = rng.nextInt(10);
      while (b == a) {
        b = rng.nextInt(10);
      }
      var c = rng.nextInt(10);
      while (c == b) {
        c = rng.nextInt(10);
      }
      out.add('$a$b$c');
    }
    return out;
  }

  bool get isFinished => _index >= totalTrials;
  int get currentTrialIndex => _index;
  double get currentSnrDb => _currentSnrDb;
  String get currentTriplet => _triplets[_index.clamp(0, totalTrials - 1)];
  List<DinTrialRecord> get records => List.unmodifiable(_records);

  /// Relative masking noise amplitude mapped monotonically from SNR (+6 dB quiet noise -> -12 dB stronger noise).
  double get currentNoiseAmplitude {
    final normalizedDifficulty =
        ((maxSnrDb - _currentSnrDb) / (maxSnrDb - minSnrDb)).clamp(0.0, 1.0);
    return double.parse(
      (0.025 + normalizedDifficulty * 0.22).toStringAsFixed(3),
    );
  }

  String spokenPhraseForCurrent() {
    return currentTriplet
        .split('')
        .map((ch) => indonesianDigitWords[int.parse(ch)] ?? ch)
        .join(', ');
  }

  bool submitResponse(String entered) {
    if (isFinished) return false;
    final clean = entered.replaceAll(RegExp(r'[^0-9]'), '');
    final target = currentTriplet;
    final ok = clean == target;
    _records.add(
      DinTrialRecord(
        trialNumber: _index + 1,
        targetTriplet: target,
        enteredTriplet: clean,
        snrRelDb: _currentSnrDb,
        correct: ok,
      ),
    );
    _currentSnrDb = (_currentSnrDb + (ok ? -stepDb : stepDb)).clamp(
      minSnrDb,
      maxSnrDb,
    );
    _index++;
    return ok;
  }

  DinSummary summarize() {
    final traj = _records.map((r) => r.snrRelDb).toList(growable: false);
    final tail = traj.length >= 8 ? traj.sublist(traj.length - 8) : traj;
    final srt = tail.isEmpty
        ? 0.0
        : double.parse(
            (tail.reduce((a, b) => a + b) / tail.length).toStringAsFixed(1),
          );
    final correctCount = _records.where((r) => r.correct).length;
    // Map -10 dB -> ~95, -4 dB -> ~68, +4 dB -> ~28
    final score = (((maxSnrDb - srt) / (maxSnrDb - minSnrDb)) * 85.0 + 12.0)
        .round()
        .clamp(5, 100);
    final band = srt <= -5.0
        ? 'good'
        : (srt <= -1.0 ? 'monitor' : 'refer_indicative');
    return DinSummary(
      srtRelDb: srt,
      indicativeScore0To100: score,
      trials: _records.length,
      correctTriplets: correctCount,
      band: band,
      snrTrajectory: traj,
    );
  }
}
