import 'hearing_screening_service.dart';

// Penafsiran hasil tes nada dalam bahasa awam (setara hearing-interpretation.ts di web).
// Tes tidak dikalibrasi, jadi yang dinilai adalah BENTUK hasil: nada yang jauh lebih lemah dari
// nada terbaik di telinga yang sama, perbedaan kiri-kanan, dan konsistensi pengulangan.

enum HearingLevel { normal, monitor, consult }

class HearingConsistency {
  final double? rightDiffDb;
  final double? leftDiffDb;
  final bool consistent;

  const HearingConsistency({
    required this.rightDiffDb,
    required this.leftDiffDb,
    required this.consistent,
  });
}

class EarFinding {
  final String label;
  final HearingLevel level;
  final String text;

  const EarFinding({
    required this.label,
    required this.level,
    required this.text,
  });
}

class HearingInterpretation {
  final HearingLevel level;
  final String headline;
  final List<EarFinding> ears;
  final List<String> notes;

  const HearingInterpretation({
    required this.level,
    required this.headline,
    required this.ears,
    required this.notes,
  });
}

const _weakDb = 12.0;
const _clearDb = 24.0;
const _stepDb = 6.0;

class _Band {
  final String name;
  final List<int> hz;
  final String example;

  const _Band(this.name, this.hz, this.example);
}

const _bands = <_Band>[
  _Band('rendah', [250, 500], 'suara berat seperti bedug atau suara pria'),
  _Band('sedang', [1000, 2000], 'suara percakapan sehari-hari'),
  _Band('tinggi', [
    4000,
    6000,
    8000,
  ], 'suara burung, bel, atau huruf s, f, dan t'),
];

HearingLevel _worst(HearingLevel a, HearingLevel b) =>
    a.index >= b.index ? a : b;

HearingConsistency compareRetest(
  HughsonWestlakeSummary main, {
  required double? rightRelDb,
  required double? leftRelDb,
}) {
  double? diff(double? a, double? b) =>
      (a != null && b != null) ? (a - b).abs() : null;
  final r = diff(main.rightThresholdRelDb[1000], rightRelDb);
  final l = diff(main.leftThresholdRelDb[1000], leftRelDb);
  final ok = [r, l].whereType<double>().every((d) => d <= _stepDb);
  return HearingConsistency(rightDiffDb: r, leftDiffDb: l, consistent: ok);
}

EarFinding describeEar(String label, Map<int, double?> thresholds) {
  final values = hearingFrequenciesHz
      .map((hz) => thresholds[hz])
      .whereType<double>()
      .toList();
  if (values.isEmpty) {
    return EarFinding(
      label: label,
      level: HearingLevel.consult,
      text:
          '$label: tidak ada nada yang terdengar pada volume tes. Bisa karena volume perangkat terlalu kecil atau pendengaran memang kurang. Ulangi dengan volume lebih besar, dan periksakan ke dokter THT bila tetap sama.',
    );
  }
  final best = values.reduce((a, b) => a < b ? a : b);
  final weak = <String>[];
  var level = HearingLevel.normal;
  for (final band in _bands) {
    var worst = 0.0;
    for (final hz in band.hz) {
      final v = thresholds[hz];
      final drop = v == null ? double.infinity : v - best;
      if (drop > worst) worst = drop;
    }
    if (worst >= _weakDb) {
      level = _worst(
        level,
        worst >= _clearDb ? HearingLevel.consult : HearingLevel.monitor,
      );
      weak.add(
        'nada ${band.name} (${band.hz.first}–${band.hz.last} Hz, ${band.example})',
      );
    }
  }
  if (best > -18) level = _worst(level, HearingLevel.monitor);
  if (weak.isEmpty) {
    final quiet = best > -18
        ? ' Namun nada terbaik pun baru terdengar pada volume cukup besar; bisa jadi volume perangkat terlalu kecil.'
        : '';
    return EarFinding(
      label: label,
      level: level,
      text: '$label: semua nada terdengar merata dengan baik.$quiet',
    );
  }
  return EarFinding(
    label: label,
    level: level,
    text:
        '$label: ${weak.join(' dan ')} terdengar lebih lemah dibanding nada terbaik Anda.',
  );
}

double? _mean(Map<int, double?> thresholds) {
  final v = hearingFrequenciesHz
      .map((hz) => thresholds[hz])
      .whereType<double>()
      .toList();
  return v.isEmpty ? null : v.reduce((a, b) => a + b) / v.length;
}

HearingInterpretation interpretHearing(
  HughsonWestlakeSummary summary,
  HearingConsistency? consistency,
) {
  final right = describeEar('Telinga kanan', summary.rightThresholdRelDb);
  final left = describeEar('Telinga kiri', summary.leftThresholdRelDb);
  final notes = <String>[];
  var level = _worst(right.level, left.level);
  final rm = _mean(summary.rightThresholdRelDb);
  final lm = _mean(summary.leftThresholdRelDb);
  if (rm != null && lm != null && (rm - lm).abs() >= _weakDb) {
    level = _worst(level, HearingLevel.consult);
    notes.add(
      'Telinga kanan dan kiri terdengar berbeda cukup jauh. Perbedaan satu sisi perlu diperiksa dokter, terutama bila muncul mendadak.',
    );
  }
  final unreliable =
      summary.reliabilityGrade == 'low' ||
      (consistency != null && !consistency.consistent);
  if (unreliable) {
    level = _worst(level, HearingLevel.monitor);
    notes.add(
      'Jawaban Anda kurang konsisten (ada jawaban "terdengar" saat hening, atau hasil pengulangan berbeda). Hasil ini kurang bisa dipercaya; ulangi di ruangan yang lebih sunyi.',
    );
  } else if (consistency != null) {
    notes.add(
      'Pengulangan nada 1000 Hz memberi hasil yang sama, jadi jawaban Anda konsisten.',
    );
  }
  final headline = switch (level) {
    HearingLevel.normal =>
      'Tidak tampak penurunan pendengaran yang jelas pada tes ini.',
    HearingLevel.monitor =>
      'Ada tanda kecil yang perlu diperhatikan. Ulangi tes beberapa hari lagi.',
    HearingLevel.consult =>
      'Ada tanda yang sebaiknya diperiksakan ke dokter THT.',
  };
  return HearingInterpretation(
    level: level,
    headline: headline,
    ears: [right, left],
    notes: notes,
  );
}
