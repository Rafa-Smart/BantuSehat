// Pure-Dart domain service for Modified Hughson-Westlake pure-tone screening (uncalibrated).
// Never claims dB HL or clinical audiometry diagnosis.

import 'dart:math' as math;

import 'seeded_random.dart';

const hearingFrequenciesHz = <int>[250, 500, 1000, 2000, 4000, 6000, 8000];

/// Synchronized 7-step logarithmic relative levels (~6 dB steps, safe cap <= 0.36).
/// Explicitly NOT calibrated to dB HL.
const hearingRelativeLevels = <double>[
  0.006, // -36 dB rel (sangat pelan)
  0.012, // -30 dB rel
  0.024, // -24 dB rel
  0.048, // -18 dB rel (sedang-pelan)
  0.095, // -12 dB rel (awal familiarisasi)
  0.190, // -6 dB rel
  0.360, // 0 dB rel (jelas, batas aman)
];

const hearingRelativeDbSteps = <double>[-36, -30, -24, -18, -12, -6, 0];

class HearingEarResult {
  final List<int> heardHz;
  final Map<int, int> lowestLevelIndexByHz;
  final Map<int, double?> thresholdRelDbByHz;

  const HearingEarResult({
    required this.heardHz,
    required this.lowestLevelIndexByHz,
    this.thresholdRelDbByHz = const {},
  });
}

class HughsonWestlakePrompt {
  final String ear; // right | left
  final int frequencyHz;
  final int levelIndex;
  final double relativeDb;
  final double amplitude;
  final bool isCatchTrial;

  const HughsonWestlakePrompt({
    required this.ear,
    required this.frequencyHz,
    required this.levelIndex,
    required this.relativeDb,
    required this.amplitude,
    required this.isCatchTrial,
  });
}

/// Satu respons pasien pada satu nada (atau nada kosong/kontrol).
class HughsonWestlakeResponse {
  const HughsonWestlakeResponse({
    required this.ear,
    required this.frequencyHz,
    required this.relativeDb,
    required this.heard,
    required this.isCatchTrial,
  });

  final String ear; // right | left
  final int frequencyHz;
  final double relativeDb;
  final bool heard;
  final bool isCatchTrial;
}

class HughsonWestlakeSummary {
  final List<int> rightHeardHz;
  final List<int> leftHeardHz;
  final Map<int, double?> rightThresholdRelDb;
  final Map<int, double?> leftThresholdRelDb;
  final int catchTrialsTotal;
  final int catchFalsePositives;
  final double falsePositiveRate;
  final bool asymmetricAlert;
  final String reliabilityGrade; // high | medium | low

  const HughsonWestlakeSummary({
    required this.rightHeardHz,
    required this.leftHeardHz,
    required this.rightThresholdRelDb,
    required this.leftThresholdRelDb,
    required this.catchTrialsTotal,
    required this.catchFalsePositives,
    required this.falsePositiveRate,
    required this.asymmetricAlert,
    required this.reliabilityGrade,
  });
}

/// Adaptive Down-2 / Up-1 Modified Hughson-Westlake screening engine with silent catch trials.
class HughsonWestlakeEngine {
  final List<int> frequencies;
  final math.Random _rng;

  int _earIdx = 0; // 0 right, 1 left, 2 complete
  int _freqIdx = 0;
  int _levelIdx = 4; // starts at -12 dB rel
  bool _lastWasUp = false;
  int _trialsAtCurrentFreq = 0;
  int _floorHeardCount = 0;
  int _ceilingMissCount = 0;
  final Map<int, int> _ascendingHeardCounts = {};

  int _totalPromptsIssued = 0;
  bool _currentIsCatch = false;
  final List<HughsonWestlakeResponse> _responseLog = [];
  int _catchTotal = 0;
  int _catchFp = 0;

  final Map<int, double?> _rightThresholds = {};
  final Map<int, double?> _leftThresholds = {};

  HughsonWestlakeEngine({List<int>? frequencies, int seed = 42})
    : frequencies = frequencies ?? hearingFrequenciesHz,
      _rng = Mulberry32(seed);

  bool get isFinished => _earIdx >= 2;
  int get earIndex => _earIdx;
  int get freqIndex => _freqIdx;
  int get totalFrequencies => frequencies.length;

  double get progressFraction {
    if (isFinished) return 1.0;
    final totalSteps = frequencies.length * 2;
    final doneSteps = (_earIdx * frequencies.length) + _freqIdx;
    return (doneSteps / totalSteps).clamp(0.02, 0.98);
  }

  HughsonWestlakePrompt get currentPrompt {
    final ear = _earIdx == 0 ? 'right' : 'left';
    final hz = frequencies[_freqIdx.clamp(0, frequencies.length - 1)];
    final idx = _levelIdx.clamp(0, hearingRelativeLevels.length - 1);
    return HughsonWestlakePrompt(
      ear: ear,
      frequencyHz: hz,
      levelIndex: idx,
      relativeDb: hearingRelativeDbSteps[idx],
      amplitude: _currentIsCatch ? 0.0 : hearingRelativeLevels[idx],
      isCatchTrial: _currentIsCatch,
    );
  }

  /// Salinan seluruh respons pasien, berurutan.
  List<HughsonWestlakeResponse> get responses =>
      List.unmodifiable(_responseLog);

  void recordResponse({required bool heard}) {
    if (isFinished) return;
    final prompt = currentPrompt;
    _responseLog.add(
      HughsonWestlakeResponse(
        ear: prompt.ear,
        frequencyHz: prompt.frequencyHz,
        relativeDb: prompt.relativeDb,
        heard: heard,
        isCatchTrial: prompt.isCatchTrial,
      ),
    );
    _totalPromptsIssued++;

    if (_currentIsCatch) {
      _catchTotal++;
      if (heard) _catchFp++;
      _currentIsCatch = false;
      return;
    }

    _trialsAtCurrentFreq++;
    final hz = frequencies[_freqIdx];

    if (heard) {
      _ceilingMissCount = 0;
      if (_lastWasUp) {
        _ascendingHeardCounts[_levelIdx] =
            (_ascendingHeardCounts[_levelIdx] ?? 0) + 1;
        if ((_ascendingHeardCounts[_levelIdx] ?? 0) >= 2) {
          _commitFrequencyThreshold(hz, hearingRelativeDbSteps[_levelIdx]);
          return;
        }
      }
      if (_levelIdx == 0) {
        _floorHeardCount++;
        if (_floorHeardCount >= 2) {
          _commitFrequencyThreshold(hz, hearingRelativeDbSteps[0]);
          return;
        }
      } else {
        _levelIdx = math.max(0, _levelIdx - 2);
      }
      _lastWasUp = false;
    } else {
      _floorHeardCount = 0;
      if (_levelIdx == hearingRelativeLevels.length - 1) {
        _ceilingMissCount++;
        if (_ceilingMissCount >= 2) {
          _commitFrequencyThreshold(hz, null);
          return;
        }
      } else {
        _levelIdx = math.min(hearingRelativeLevels.length - 1, _levelIdx + 1);
        _lastWasUp = true;
      }
    }

    if (_trialsAtCurrentFreq >= 8) {
      final bestAscIdx = _ascendingHeardCounts.keys.isEmpty
          ? (heard ? _levelIdx : null)
          : _ascendingHeardCounts.keys.reduce(math.min);
      _commitFrequencyThreshold(
        hz,
        bestAscIdx == null ? null : hearingRelativeDbSteps[bestAscIdx],
      );
      return;
    }

    // Inject silent catch trial roughly every 5 prompts (never first prompt of a frequency)
    if (_totalPromptsIssued >= 3 &&
        _trialsAtCurrentFreq >= 1 &&
        _rng.nextInt(5) == 0) {
      _currentIsCatch = true;
    }
  }

  void _commitFrequencyThreshold(int hz, double? thresholdRelDb) {
    if (_earIdx == 0) {
      _rightThresholds[hz] = thresholdRelDb;
    } else {
      _leftThresholds[hz] = thresholdRelDb;
    }
    _resetFrequencyState();
    if (_freqIdx + 1 < frequencies.length) {
      _freqIdx++;
    } else if (_earIdx == 0) {
      _earIdx = 1;
      _freqIdx = 0;
    } else {
      _earIdx = 2;
    }
  }

  void _resetFrequencyState() {
    _levelIdx = 4; // -12 dB rel
    _lastWasUp = false;
    _trialsAtCurrentFreq = 0;
    _floorHeardCount = 0;
    _ceilingMissCount = 0;
    _ascendingHeardCounts.clear();
    _currentIsCatch = false;
  }

  HughsonWestlakeSummary summarize() {
    final rightHeard = <int>[];
    final leftHeard = <int>[];
    final rightVals = <double>[];
    final leftVals = <double>[];

    for (final hz in frequencies) {
      final r = _rightThresholds[hz];
      final l = _leftThresholds[hz];
      if (r != null) {
        rightHeard.add(hz);
        rightVals.add(r);
      }
      if (l != null) {
        leftHeard.add(hz);
        leftVals.add(l);
      }
    }

    var asym = false;
    if (rightVals.isNotEmpty && leftVals.isNotEmpty) {
      final rMean = rightVals.reduce((a, b) => a + b) / rightVals.length;
      final lMean = leftVals.reduce((a, b) => a + b) / leftVals.length;
      if ((rMean - lMean).abs() >= 12.0) asym = true;
    } else if ((rightHeard.length - leftHeard.length).abs() >= 2) {
      asym = true;
    }

    final fpRate = _catchTotal > 0 ? _catchFp / _catchTotal : 0.0;
    // No catch trials means false positives were never checked, so "high" is unearned.
    final reliability = (_catchTotal == 0)
        ? 'medium'
        : (_catchFp == 0 ? 'high' : (fpRate <= 0.25 ? 'medium' : 'low'));

    return HughsonWestlakeSummary(
      rightHeardHz: rightHeard,
      leftHeardHz: leftHeard,
      rightThresholdRelDb: Map.unmodifiable(_rightThresholds),
      leftThresholdRelDb: Map.unmodifiable(_leftThresholds),
      catchTrialsTotal: _catchTotal,
      catchFalsePositives: _catchFp,
      falsePositiveRate: double.parse(fpRate.toStringAsFixed(2)),
      asymmetricAlert: asym,
      reliabilityGrade: reliability,
    );
  }
}

String summarizeHearingOutcome({
  required List<int> rightHeardHz,
  required List<int> leftHeardHz,
  bool asymmetricAlert = false,
}) {
  final totalExpected = hearingFrequenciesHz.length * 2;
  final totalHeard = rightHeardHz.length + leftHeardHz.length;
  final asymNote = asymmetricAlert
      ? ' Ada perbedaan yang cukup jelas antara pendengaran telinga kanan dan kiri.'
      : '';
  if (totalHeard == totalExpected && !asymmetricAlert) {
    return 'Semua nada tes (250–8000 Hz) terdengar di kedua telinga pada volume yang wajar. Ini tes awal, bukan tes pendengaran resmi (audiometri) dengan alat terkalibrasi.';
  }
  if (totalHeard >= totalExpected - 2 && !asymmetricAlert) {
    return 'Sebagian besar nada terdengar ($totalHeard/$totalExpected nada). Jika Anda merasa pendengaran menurun, periksakan ke puskesmas atau dokter THT.';
  }
  return 'Beberapa nada tidak terdengar pada volume yang wajar ($totalHeard/$totalExpected).$asymNote Sebaiknya periksakan ke dokter THT untuk tes pendengaran resmi (audiometri).';
}
