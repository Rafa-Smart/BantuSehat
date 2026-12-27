// Pure-Dart domain helpers for non-diagnostic cognitive screening tasks.
// Includes: PVT Reaction Time, 5-Set Verbal Delayed Recall, 2D Spatial TMT A/B,
// 24-Trial Stroop (Neutral/Congruent/Incongruent), WAIS-style Digit Span,
// 9-Symbol SDMT, and Digital Clock Drawing kinematics + Shulman 5-point rubric.

import 'dart:math' as math;

import 'seeded_random.dart';

int computeMedianMs(List<int> samplesMs) {
  if (samplesMs.isEmpty) return 0;
  final sorted = List<int>.from(samplesMs)..sort();
  final mid = sorted.length ~/ 2;
  if (sorted.length.isOdd) return sorted[mid];
  return ((sorted[mid - 1] + sorted[mid]) / 2).round();
}

int computeIqrMs(List<int> samplesMs) {
  if (samplesMs.length < 4) return 0;
  final sorted = List<int>.from(samplesMs)..sort();
  final q1 = sorted[(sorted.length * 0.25).floor()];
  final q3 = sorted[(sorted.length * 0.75).floor().clamp(0, sorted.length - 1)];
  return math.max(0, q3 - q1);
}

int countReactionLapses(List<int> samplesMs, {int thresholdMs = 500}) {
  return samplesMs.where((ms) => ms >= thresholdMs).length;
}

String summarizeReaction(
  int medianMs,
  int lapses,
  int trials, {
  int falseStarts = 0,
}) {
  return 'Waktu reaksi tengah (median) Anda $medianMs ms dari $trials percobaan ($lapses respons ≥500 ms, $falseStarts terlalu cepat). '
      'Data ini untuk pemantauan pribadi, bukan diagnosis.';
}

// ── 5-Set Verbal Delayed Recall ─────────────────────────────────────────────
class RecallWordSet {
  final List<String> targets;
  final List<String> distractors;
  final List<({String prompt, int answer, List<int> choices})> mathDistractors;

  const RecallWordSet({
    required this.targets,
    required this.distractors,
    required this.mathDistractors,
  });

  List<String> get allRecognitionOptions => [...targets, ...distractors];
}

const recallWordSets = <RecallWordSet>[
  RecallWordSet(
    targets: ['Meja', 'Melati', 'Sepeda', 'Biru', 'Dokter'],
    distractors: ['Kursi', 'Mawar', 'Kereta', 'Hijau', 'Guru'],
    mathDistractors: [
      (prompt: '24 − 7 = ?', answer: 17, choices: [17, 15, 19]),
      (prompt: '13 + 9 = ?', answer: 22, choices: [20, 24, 22]),
      (prompt: '30 − 12 = ?', answer: 18, choices: [16, 18, 21]),
    ],
  ),
  RecallWordSet(
    targets: ['Buku', 'Anggrek', 'Perahu', 'Merah', 'Petani'],
    distractors: ['Pena', 'Kamboja', 'Pesawat', 'Kuning', 'Pelukis'],
    mathDistractors: [
      (prompt: '27 − 8 = ?', answer: 19, choices: [17, 21, 19]),
      (prompt: '15 + 7 = ?', answer: 22, choices: [22, 21, 23]),
      (prompt: '40 − 14 = ?', answer: 26, choices: [24, 26, 28]),
    ],
  ),
  RecallWordSet(
    targets: ['Lampu', 'Teratai', 'Kereta', 'Ungu', 'Koki'],
    distractors: ['Kipas', 'Kenanga', 'Bus', 'Jingga', 'Nelayan'],
    mathDistractors: [
      (prompt: '31 − 6 = ?', answer: 25, choices: [23, 25, 27]),
      (prompt: '14 + 8 = ?', answer: 22, choices: [22, 20, 24]),
      (prompt: '50 − 17 = ?', answer: 33, choices: [31, 35, 33]),
    ],
  ),
  RecallWordSet(
    targets: ['Jam', 'Matahari', 'Mobil', 'Putih', 'Pilot'],
    distractors: ['Kunci', 'Bulan', 'Truk', 'Hitam', 'Arsitek'],
    mathDistractors: [
      (prompt: '22 − 5 = ?', answer: 17, choices: [15, 18, 17]),
      (prompt: '16 + 9 = ?', answer: 25, choices: [25, 24, 27]),
      (prompt: '36 − 11 = ?', answer: 25, choices: [23, 25, 27]),
    ],
  ),
  RecallWordSet(
    targets: ['Pintu', 'Kaktus', 'Kapal', 'Cokelat', 'Perawat'],
    distractors: ['Jendela', 'Bambu', 'Becak', 'Abu', 'Sopir'],
    mathDistractors: [
      (prompt: '29 − 6 = ?', answer: 23, choices: [23, 21, 25]),
      (prompt: '18 + 6 = ?', answer: 24, choices: [22, 24, 26]),
      (prompt: '45 − 18 = ?', answer: 27, choices: [25, 29, 27]),
    ],
  ),
];

String summarizeRecall(int recalled, int total, {int? freeRecalled}) {
  final freePart = freeRecalled != null
      ? ' ($freeRecalled diingat sendiri)'
      : '';
  return 'Anda mengingat $recalled dari $total kata$freePart setelah soal pengalih. '
      'Ini bukan tes Mini-Cog dan bukan diagnosis gangguan daya ingat.';
}

// ── 2D Spatial Trail Making Test A & B ──────────────────────────────────────
const List<String> tmtASequence15 = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  '11',
  '12',
  '13',
  '14',
  '15',
];

const List<String> tmtBSequence = ['1', 'A', '2', 'B', '3', 'C', '4', 'D'];

const List<String> tmtBSequence16 = [
  '1',
  'A',
  '2',
  'B',
  '3',
  'C',
  '4',
  'D',
  '5',
  'E',
  '6',
  'F',
  '7',
  'G',
  '8',
  'H',
];

class SpatialTrailNode {
  final String label;
  final double nx; // 0.08..0.92
  final double ny; // 0.08..0.92

  const SpatialTrailNode({
    required this.label,
    required this.nx,
    required this.ny,
  });
}

/// Places trail nodes in non-overlapping 2D canvas positions using jittered stratified cells.
List<SpatialTrailNode> generateSpatialTrailNodes(
  List<String> labels,
  int seed,
) {
  final rng = Mulberry32(seed);
  final count = labels.length;
  final cols = count <= 8 ? 4 : 4;
  final rows = (count / cols).ceil();
  final slots = <(int r, int c)>[];
  for (var r = 0; r < rows; r++) {
    for (var c = 0; c < cols; c++) {
      slots.add((r, c));
    }
  }
  slots.shuffle(rng);

  final out = <SpatialTrailNode>[];
  for (var i = 0; i < count; i++) {
    final slot = slots[i];
    final cellW = 0.84 / cols;
    final cellH = 0.84 / rows;
    final nx = 0.08 + (slot.$2 + 0.25 + rng.nextDouble() * 0.5) * cellW;
    final ny = 0.08 + (slot.$1 + 0.25 + rng.nextDouble() * 0.5) * cellH;
    out.add(SpatialTrailNode(label: labels[i], nx: nx, ny: ny));
  }
  return out;
}

double computeTmtRatio(int tmtAMs, int tmtBMs) {
  if (tmtAMs <= 0) return 1.0;
  return double.parse((tmtBMs / tmtAMs).toStringAsFixed(2));
}

String summarizeTrail(int completionMs, int errors, {int itemCount = 15}) {
  final sec = (completionMs / 1000).toStringAsFixed(1);
  return 'Sambung titik A (1–$itemCount) selesai dalam $sec detik dengan $errors salah ketuk. '
      'Ini memantau kecepatan mata dan tangan, bukan diagnosis.';
}

String summarizeTmtB(int completionMs, int errors, {int itemCount = 16}) {
  final sec = (completionMs / 1000).toStringAsFixed(1);
  return 'Sambung titik B ($itemCount titik bergantian angka-huruf) selesai dalam $sec detik dengan $errors salah ketuk. '
      'Ini memantau kelincahan berpikir, bukan diagnosis.';
}

// ── 24-Trial Stroop (Neutral, Congruent, Incongruent) ───────────────────────
enum StroopCondition { neutral, congruent, incongruent }

class StroopTrialSpec {
  final StroopCondition condition;
  final String displayWord;
  final int inkIndex; // 0..3

  const StroopTrialSpec({
    required this.condition,
    required this.displayWord,
    required this.inkIndex,
  });
}

const stroopColorLabels = <String>['MERAH', 'HIJAU', 'BIRU', 'KUNING'];

List<StroopTrialSpec> buildStroopTrials({int seed = 77, int perCondition = 8}) {
  final rng = Mulberry32(seed);
  final trials = <StroopTrialSpec>[];
  for (var i = 0; i < perCondition; i++) {
    final inkN = i % 4;
    trials.add(
      StroopTrialSpec(
        condition: StroopCondition.neutral,
        displayWord: 'XXXX',
        inkIndex: inkN,
      ),
    );
    final inkC = (i + 1) % 4;
    trials.add(
      StroopTrialSpec(
        condition: StroopCondition.congruent,
        displayWord: stroopColorLabels[inkC],
        inkIndex: inkC,
      ),
    );
    final wordI = (i + 2) % 4;
    final inkI = (wordI + 1 + rng.nextInt(3)) % 4;
    trials.add(
      StroopTrialSpec(
        condition: StroopCondition.incongruent,
        displayWord: stroopColorLabels[wordI],
        inkIndex: inkI,
      ),
    );
  }
  trials.shuffle(rng);
  return trials;
}

class StroopSummary {
  final int neutralMedianMs;
  final int congruentMedianMs;
  final int incongruentMedianMs;
  final int interferenceMs;
  final int accuracyPct;
  final String reliabilityGrade;

  const StroopSummary({
    this.neutralMedianMs = 0,
    required this.congruentMedianMs,
    required this.incongruentMedianMs,
    required this.interferenceMs,
    required this.accuracyPct,
    this.reliabilityGrade = 'high',
  });
}

StroopSummary summarizeStroop({
  List<int> neutralRtsMs = const [],
  required List<int> congruentRtsMs,
  required List<int> incongruentRtsMs,
  required int correctCount,
  required int totalTrials,
}) {
  final neut = computeMedianMs(neutralRtsMs);
  final cong = computeMedianMs(congruentRtsMs);
  final incong = computeMedianMs(incongruentRtsMs);
  final acc = totalTrials > 0
      ? ((correctCount / totalTrials) * 100).round()
      : 0;
  final hasData = congruentRtsMs.isNotEmpty && incongruentRtsMs.isNotEmpty;
  final reliability = !hasData || acc < 50
      ? 'low'
      : (acc >= 75 ? 'high' : 'medium');
  return StroopSummary(
    neutralMedianMs: neut,
    congruentMedianMs: cong,
    incongruentMedianMs: incong,
    interferenceMs: hasData ? incong - cong : 0,
    accuracyPct: acc.clamp(0, 100),
    reliabilityGrade: reliability,
  );
}

// ── WAIS-Style Digit Span Engine (2 Trials/Length, Discontinue on 2/2 Miss) ─
class DigitSpanAttemptRecord {
  const DigitSpanAttemptRecord({
    required this.backward,
    required this.length,
    required this.expected,
    required this.input,
    required this.correct,
  });

  final bool backward;
  final int length;
  final String expected;
  final String input;
  final bool correct;
}

class DigitSpanEngine {
  final math.Random _rng;

  /// Seluruh jawaban pasien berurutan (untuk lembar jawaban).
  final List<DigitSpanAttemptRecord> attempts = [];
  bool backward = false;
  int currentLength = 3;
  int trialAtLength = 0; // 0 or 1
  int passedAtLength = 0;
  int maxForward = 0;
  int maxBackward = 0;
  int totalPoints = 0;
  bool finished = false;
  String currentSequence = '';

  DigitSpanEngine({int seed = 33}) : _rng = Mulberry32(seed) {
    _generateSequence();
  }

  void _generateSequence() {
    final buf = StringBuffer();
    int? prev;
    for (var i = 0; i < currentLength; i++) {
      var d = _rng.nextInt(10);
      while (d == prev) {
        d = _rng.nextInt(10);
      }
      buf.write(d);
      prev = d;
    }
    currentSequence = buf.toString();
  }

  String get expectedAnswer =>
      backward ? currentSequence.split('').reversed.join() : currentSequence;

  bool submit(String rawInput) {
    if (finished) return false;
    final ok = rawInput.trim() == expectedAnswer;
    attempts.add(
      DigitSpanAttemptRecord(
        backward: backward,
        length: currentLength,
        expected: expectedAnswer,
        input: rawInput,
        correct: ok,
      ),
    );
    if (ok) {
      totalPoints++;
      passedAtLength++;
      if (!backward) {
        if (currentLength > maxForward) maxForward = currentLength;
      } else {
        if (currentLength > maxBackward) maxBackward = currentLength;
      }
    }

    if (trialAtLength == 0) {
      trialAtLength = 1;
      _generateSequence();
      return ok;
    }

    // Completed 2 trials at this span length
    final maxCap = backward ? 8 : 9;
    if (passedAtLength > 0 && currentLength < maxCap) {
      currentLength++;
      trialAtLength = 0;
      passedAtLength = 0;
      _generateSequence();
      return ok;
    }

    // Discontinue current phase (failed both trials at this length or reached ceiling)
    if (!backward) {
      backward = true;
      currentLength = 2;
      trialAtLength = 0;
      passedAtLength = 0;
      _generateSequence();
    } else {
      finished = true;
    }
    return ok;
  }
}

// ── SDMT (9 Standard Symbols, 90 Seconds) ───────────────────────────────────
const sdmtSymbols9 = <String>['▲', '●', '■', '◆', '★', '✚', '▼', '⬟', '⬢'];

// ── Digital Clock Drawing Kinematics + Shulman 5-Point Rubric ───────────────
class ClockStrokePoint {
  final double x;
  final double y;
  final int timestampMs;
  const ClockStrokePoint(this.x, this.y, this.timestampMs);
}

class ClockKinematicsSummary {
  final int strokeCount;
  final int completionMs;
  final double inkTimeRatio;
  final int maxHesitationMs;
  final int quadrantCoverage; // 0..4
  final double contourCircularity; // 0..1

  const ClockKinematicsSummary({
    required this.strokeCount,
    required this.completionMs,
    required this.inkTimeRatio,
    required this.maxHesitationMs,
    required this.quadrantCoverage,
    required this.contourCircularity,
  });
}

ClockKinematicsSummary analyzeClockDrawing({
  required List<List<ClockStrokePoint>> strokes,
  required double canvasSize,
}) {
  if (strokes.isEmpty) {
    return const ClockKinematicsSummary(
      strokeCount: 0,
      completionMs: 0,
      inkTimeRatio: 0,
      maxHesitationMs: 0,
      quadrantCoverage: 0,
      contourCircularity: 0,
    );
  }

  final nonEmpty = strokes.where((s) => s.length >= 2).toList();
  if (nonEmpty.isEmpty) {
    return const ClockKinematicsSummary(
      strokeCount: 0,
      completionMs: 0,
      inkTimeRatio: 0,
      maxHesitationMs: 0,
      quadrantCoverage: 0,
      contourCircularity: 0,
    );
  }

  final startMs = nonEmpty.first.first.timestampMs;
  final endMs = nonEmpty.last.last.timestampMs;
  final totalMs = math.max(1000, endMs - startMs);

  var inkMs = 0;
  var maxPauseMs = 0;
  final quadrants = <int>{};
  final half = canvasSize / 2.0;

  for (var i = 0; i < nonEmpty.length; i++) {
    final s = nonEmpty[i];
    inkMs += math.max(0, s.last.timestampMs - s.first.timestampMs);
    if (i > 0) {
      final pause = math.max(
        0,
        s.first.timestampMs - nonEmpty[i - 1].last.timestampMs,
      );
      if (pause > maxPauseMs) maxPauseMs = pause;
    }
    for (final p in s) {
      final q = (p.y < half ? 0 : 2) + (p.x < half ? 0 : 1);
      quadrants.add(q);
    }
  }

  // Estimate outer contour circularity from the longest stroke
  final longest = nonEmpty.reduce((a, b) => a.length >= b.length ? a : b);
  double circularity = 0.0;
  if (longest.length >= 12) {
    final cx = longest.map((p) => p.x).reduce((a, b) => a + b) / longest.length;
    final cy = longest.map((p) => p.y).reduce((a, b) => a + b) / longest.length;
    final radii = longest
        .map(
          (p) => math.sqrt((p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy)),
        )
        .toList();
    final meanR = radii.reduce((a, b) => a + b) / radii.length;
    if (meanR > canvasSize * 0.15) {
      final varR =
          radii.map((r) => (r - meanR) * (r - meanR)).reduce((a, b) => a + b) /
          radii.length;
      final cv = math.sqrt(varR) / meanR;
      circularity = (1.0 - cv).clamp(0.0, 1.0);
    }
  }

  return ClockKinematicsSummary(
    strokeCount: nonEmpty.length,
    completionMs: totalMs,
    inkTimeRatio: double.parse(
      (inkMs / totalMs).clamp(0.0, 1.0).toStringAsFixed(2),
    ),
    maxHesitationMs: maxPauseMs,
    quadrantCoverage: quadrants.length,
    contourCircularity: double.parse(circularity.toStringAsFixed(2)),
  );
}

const clockRubricCriteria = <String>[
  'Lingkaran jam tertutup rapi & proporsional',
  'Seluruh angka 1–12 lengkap tanpa duplikasi',
  'Posisi angka terdistribusi wajar di 4 kuadran',
  'Terdapat 2 jarum dengan panjang berbeda',
  'Jarum mengarah tepat ke pukul 11:10',
];
