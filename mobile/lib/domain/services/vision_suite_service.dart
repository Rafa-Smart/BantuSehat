// Pure domain helpers for extended non-diagnostic vision screening suite:
// Contrast Sensitivity (sRGB gamma-corrected Pelli-Robson forced-choice),
// Amsler Grid 20x20, Jaeger Near Vision (forced-choice verified), Duochrome (3-trial),
// and Visual Field (20-trial randomized + fixation-check + reliability).

import 'dart:math' as math;

import 'seeded_random.dart';

const contrastLogCsLevels = <double>[
  0.00,
  0.15,
  0.30,
  0.45,
  0.60,
  0.75,
  0.90,
  1.05,
  1.20,
  1.35,
  1.50,
  1.65,
  1.80,
  1.95,
];

const sloanContrastLetters = <String>[
  'C',
  'D',
  'H',
  'K',
  'N',
  'O',
  'R',
  'S',
  'V',
  'Z',
];

/// Converts logCS to gamma-corrected sRGB foreground channel (0..254) on white (#FFFFFF).
/// Uses inverse IEC 61966-2-1 sRGB transfer function so physical luminance ratio
/// approximates Weber contrast `10^(-logCS)` on consumer displays.
int contrastGrayChannel(double logCs) {
  final clamped = logCs.clamp(0.0, 2.2);
  final weber = math.pow(10, -clamped).toDouble().clamp(0.005, 1.0);
  final linearLuminance = (1.0 - weber).clamp(0.0, 1.0);
  final srgb = linearLuminance <= 0.0031308
      ? 12.92 * linearLuminance
      : 1.055 * math.pow(linearLuminance, 1.0 / 2.4).toDouble() - 0.055;
  return (255.0 * srgb).round().clamp(0, 254);
}

/// Generates 6 deterministic forced-choice Sloan letter options including [target].
List<String> buildContrastLetterChoices(String target, int seed) {
  final rng = Mulberry32(seed);
  final pool = sloanContrastLetters.where((c) => c != target).toList()
    ..shuffle(rng);
  final choices = <String>[target, ...pool.take(5)]..shuffle(rng);
  return choices;
}

/// Computes Pelli-Robson fractional logCS score (+0.15 per passed triplet >=2/3,
/// +0.05 per correct letter in partial final triplet).
double computePelliRobsonLogCs(List<int> correctPerTriplet) {
  var totalLettersCorrect = 0;
  for (final c in correctPerTriplet) {
    final safeC = c.clamp(0, 3);
    totalLettersCorrect += safeC;
    if (safeC < 2) {
      break;
    }
  }
  final score = ((totalLettersCorrect - 3).clamp(0, 42)) * 0.05;
  return double.parse(score.clamp(0.0, 2.10).toStringAsFixed(2));
}

// ── Amsler Grid (20x20) ─────────────────────────────────────────────────────
const int amslerGridDimension = 20;

enum AmslerMarkType { wavy, scotoma, blur }

class AmslerSummary {
  final bool isNormal;
  final int markedCount;
  final double affectedPct;
  final Map<String, int> marksByType;
  final Map<String, int> marksByQuadrant;

  const AmslerSummary({
    required this.isNormal,
    required this.markedCount,
    required this.affectedPct,
    required this.marksByType,
    required this.marksByQuadrant,
  });
}

AmslerSummary summarizeAmslerGrid(
  Map<String, AmslerMarkType> marks, {
  int gridSize = amslerGridDimension,
}) {
  final byType = <String, int>{'wavy': 0, 'scotoma': 0, 'blur': 0};
  final byQuad = <String, int>{
    'upper_left': 0,
    'upper_right': 0,
    'lower_left': 0,
    'lower_right': 0,
  };
  final half = gridSize / 2.0;

  for (final entry in marks.entries) {
    byType[entry.value.name] = (byType[entry.value.name] ?? 0) + 1;
    final match = RegExp(r'^R(\d+)C(\d+)$').firstMatch(entry.key);
    if (match != null) {
      final r = int.parse(match.group(1)!);
      final c = int.parse(match.group(2)!);
      final q = r < half
          ? (c < half ? 'upper_left' : 'upper_right')
          : (c < half ? 'lower_left' : 'lower_right');
      byQuad[q] = (byQuad[q] ?? 0) + 1;
    }
  }
  final totalCells = gridSize * gridSize;
  final pct = totalCells > 0 ? (marks.length / totalCells) * 100.0 : 0.0;
  return AmslerSummary(
    isNormal: marks.isEmpty,
    markedCount: marks.length,
    affectedPct: double.parse(pct.toStringAsFixed(1)),
    marksByType: byType,
    marksByQuadrant: byQuad,
  );
}

// ── Jaeger Near Vision (Unique Passages + Verification) ─────────────────────
const jaegerHeightsMm = <int, double>{
  1: 0.50,
  2: 0.62,
  3: 0.75,
  5: 1.00,
  7: 1.35,
  10: 1.80,
  14: 2.50,
};

const jaegerLevels = <int>[14, 10, 7, 5, 3, 2, 1];

class JaegerPassage {
  final int jLevel;
  final String mEquivalent;
  final String sentence;
  final String keyword;
  final List<String> options;

  const JaegerPassage({
    required this.jLevel,
    required this.mEquivalent,
    required this.sentence,
    required this.keyword,
    required this.options,
  });
}

const jaegerPassages = <int, JaegerPassage>{
  14: JaegerPassage(
    jLevel: 14,
    mEquivalent: '2.0M · N18',
    sentence: 'Pagi hari matahari terbit hangat di atas kebun teh.',
    keyword: 'kebun teh',
    options: ['kebun teh', 'pantai barat', 'hutan pinus', 'pasar pagi'],
  ),
  10: JaegerPassage(
    jLevel: 10,
    mEquivalent: '1.4M · N14',
    sentence: 'Minum air putih cukup membantu menjaga fokus sepanjang hari.',
    keyword: 'air putih',
    options: ['air putih', 'kopi hitam', 'teh manis', 'susu hangat'],
  ),
  7: JaegerPassage(
    jLevel: 7,
    mEquivalent: '1.0M · N10',
    sentence: 'Istirahatkan mata dua puluh detik setiap selesai menatap layar.',
    keyword: 'menatap layar',
    options: [
      'menatap layar',
      'membaca koran',
      'mengemudi malam',
      'berlari cepat',
    ],
  ),
  5: JaegerPassage(
    jLevel: 5,
    mEquivalent: '0.8M · N8',
    sentence:
        'Cahaya lampu baca sebaiknya datang dari samping agar tidak silau.',
    keyword: 'dari samping',
    options: ['dari samping', 'dari bawah', 'amat redup', 'berkedip cepat'],
  ),
  3: JaegerPassage(
    jLevel: 3,
    mEquivalent: '0.6M · N6',
    sentence:
        'Pemeriksaan refraksi rutin membantu mendeteksi perubahan fokus dini.',
    keyword: 'perubahan fokus',
    options: [
      'perubahan fokus',
      'tekanan darah',
      'detak jantung',
      'suhu ruangan',
    ],
  ),
  2: JaegerPassage(
    jLevel: 2,
    mEquivalent: '0.5M · N5',
    sentence:
        'Huruf kecil pada etiket obat perlu dibaca teliti sebelum diminum.',
    keyword: 'etiket obat',
    options: ['etiket obat', 'tiket kereta', 'buku catatan', 'peta jalan'],
  ),
  1: JaegerPassage(
    jLevel: 1,
    mEquivalent: '0.4M · N4',
    sentence: 'Ketajaman baca jarak dekat dinilai pada jarak nyaman sekitar tiga puluh lima sentimeter.',
    keyword: 'tiga puluh lima',
    options: [
      'tiga puluh lima',
      'dua puluh dua',
      'lima puluh enam',
      'seratus meter',
    ],
  ),
};

List<String> buildJaegerChoices(JaegerPassage passage, int seed) {
  final rnd = Mulberry32(seed);
  final out = List<String>.from(passage.options);
  if (!out.contains(passage.keyword) && out.isNotEmpty) {
    out[0] = passage.keyword;
  }
  out.shuffle(rnd);
  return out;
}

double jaegerFontSizeDp(int jLevel, double pixelsPerMm) {
  final mm = jaegerHeightsMm[jLevel] ?? 1.0;
  return (mm * pixelsPerMm * 1.4).clamp(7.0, 96.0);
}

// ── Duochrome 3-Trial Consistency ───────────────────────────────────────────
class DuochromeSummary {
  final String preference; // red | green | equal
  final bool consistent;
  final int agreementCount;

  const DuochromeSummary({
    required this.preference,
    required this.consistent,
    required this.agreementCount,
  });
}

DuochromeSummary summarizeDuochromeTrials(List<String> preferences) {
  if (preferences.isEmpty) {
    return const DuochromeSummary(
      preference: 'equal',
      consistent: false,
      agreementCount: 0,
    );
  }
  final counts = <String, int>{'red': 0, 'green': 0, 'equal': 0};
  for (final p in preferences) {
    if (counts.containsKey(p)) {
      counts[p] = (counts[p] ?? 0) + 1;
    }
  }
  var bestKey = 'equal';
  var bestCount = 0;
  for (final e in counts.entries) {
    if (e.value > bestCount) {
      bestKey = e.key;
      bestCount = e.value;
    }
  }
  final needed = (preferences.length / 2).ceil();
  final consistent = bestCount >= needed && bestCount >= 2;
  return DuochromeSummary(
    preference: consistent ? bestKey : 'equal',
    consistent: consistent,
    agreementCount: bestCount,
  );
}

// ── Visual Field (20 Trials/Eye: 16 Stimuli + 2 FP + 2 Fixation Checks) ────
enum VisionQuadrant { upperLeft, upperRight, lowerLeft, lowerRight }

enum VisualFieldTrialKind { stimulus, blankCatch, fixationCatch }

class VisualFieldScheduleItem {
  final VisualFieldTrialKind kind;
  final VisionQuadrant? quadrant;
  final bool outerRing;
  final bool dimStimulus;
  final int delayMs;

  const VisualFieldScheduleItem({
    required this.kind,
    this.quadrant,
    this.outerRing = false,
    this.dimStimulus = false,
    required this.delayMs,
  });
}

List<VisualFieldScheduleItem> buildVisualFieldSchedule(int seed) {
  final rng = Mulberry32(seed);
  final items = <VisualFieldScheduleItem>[];
  for (final q in VisionQuadrant.values) {
    for (final outer in const [false, true]) {
      for (final dim in const [false, true]) {
        items.add(
          VisualFieldScheduleItem(
            kind: VisualFieldTrialKind.stimulus,
            quadrant: q,
            outerRing: outer,
            dimStimulus: dim,
            delayMs: 850 + rng.nextInt(1250),
          ),
        );
      }
    }
  }
  for (var i = 0; i < 2; i++) {
    items.add(
      VisualFieldScheduleItem(
        kind: VisualFieldTrialKind.blankCatch,
        delayMs: 900 + rng.nextInt(1100),
      ),
    );
    items.add(
      VisualFieldScheduleItem(
        kind: VisualFieldTrialKind.fixationCatch,
        delayMs: 950 + rng.nextInt(1050),
      ),
    );
  }
  items.shuffle(rng);
  return items;
}

class VisualFieldSummary {
  final int missedCount;
  final int totalStimuli;
  final Map<String, int> missedByQuadrant;
  final Map<String, double> seenRatioByQuadrant;

  /// Null bila tidak ada stimulus yang terlihat (sama dengan web).
  final int? medianRtMs;
  final int falsePositives;
  final int fixationLosses;
  final String reliabilityGrade;

  const VisualFieldSummary({
    required this.missedCount,
    this.totalStimuli = 0,
    required this.missedByQuadrant,
    this.seenRatioByQuadrant = const {},
    required this.medianRtMs,
    required this.falsePositives,
    this.fixationLosses = 0,
    this.reliabilityGrade = 'high',
  });
}

VisualFieldSummary summarizeVisualField({
  required List<({VisionQuadrant quadrant, bool seen, int? rtMs})> trials,
  required int falsePositives,
  int fixationLosses = 0,
}) {
  final byQ = <String, int>{
    'upper_left': 0,
    'upper_right': 0,
    'lower_left': 0,
    'lower_right': 0,
  };
  final totalByQ = <String, int>{
    'upper_left': 0,
    'upper_right': 0,
    'lower_left': 0,
    'lower_right': 0,
  };
  final rts = <int>[];
  var missed = 0;

  for (final t in trials) {
    final key = switch (t.quadrant) {
      VisionQuadrant.upperLeft => 'upper_left',
      VisionQuadrant.upperRight => 'upper_right',
      VisionQuadrant.lowerLeft => 'lower_left',
      VisionQuadrant.lowerRight => 'lower_right',
    };
    totalByQ[key] = (totalByQ[key] ?? 0) + 1;
    if (!t.seen) {
      missed++;
      byQ[key] = (byQ[key] ?? 0) + 1;
    } else if (t.rtMs != null) {
      rts.add(t.rtMs!);
    }
  }

  final ratios = <String, double>{};
  for (final k in totalByQ.keys) {
    final tot = totalByQ[k] ?? 0;
    final m = byQ[k] ?? 0;
    ratios[k] = tot > 0
        ? double.parse(((tot - m) / tot).toStringAsFixed(2))
        : 1.0;
  }

  rts.sort();
  // Median baku (rata-rata dua nilai tengah bila genap); null bila kosong.
  final int? medianRt = rts.isEmpty
      ? null
      : rts.length.isOdd
      ? rts[rts.length ~/ 2]
      : ((rts[rts.length ~/ 2 - 1] + rts[rts.length ~/ 2]) / 2).round();

  final reliability = (falsePositives <= 1 && fixationLosses == 0)
      ? 'high'
      : (falsePositives <= 2 && fixationLosses <= 1 ? 'medium' : 'low');

  return VisualFieldSummary(
    missedCount: missed,
    totalStimuli: trials.length,
    missedByQuadrant: byQ,
    seenRatioByQuadrant: ratios,
    medianRtMs: medianRt,
    falsePositives: falsePositives,
    fixationLosses: fixationLosses,
    reliabilityGrade: reliability,
  );
}
