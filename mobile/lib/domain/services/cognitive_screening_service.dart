// Pure domain helpers for non-diagnostic cognitive screening tasks.
// Phase 1: Reaction Time, 3-Word Recall (not Mini-Cog), and Simple Trail-Making.

int computeMedianMs(List<int> samplesMs) {
  if (samplesMs.isEmpty) return 0;
  final sorted = List<int>.from(samplesMs)..sort();
  final mid = sorted.length ~/ 2;
  if (sorted.length.isOdd) return sorted[mid];
  return ((sorted[mid - 1] + sorted[mid]) / 2).round();
}

int countReactionLapses(List<int> samplesMs, {int thresholdMs = 500}) {
  return samplesMs.where((ms) => ms >= thresholdMs).length;
}

String summarizeReaction(int medianMs, int lapses, int trials) {
  return 'Median waktu reaksi $medianMs ms dari $trials percobaan ($lapses respons ≥500 ms). '
      'Data ini untuk pemantauan pribadi, bukan diagnosis.';
}

String summarizeRecall(int recalled, int total) {
  return 'Mengingat $recalled dari $total kata setelah pengalih perhatian singkat. '
      'Bukan instrumen Mini-Cog dan bukan diagnosis gangguan memori.';
}

String summarizeTrail(int completionMs, int errors) {
  final sec = (completionMs / 1000).toStringAsFixed(1);
  return 'Menyelesaikan urutan 1–8 dalam $sec detik dengan $errors salah ketuk. '
      'Latihan & pemantauan pribadi, bukan diagnosis.';
}

const List<String> tmtBSequence = [
  '1', 'A', '2', 'B', '3', 'C', '4', 'D',
];

String summarizeTmtB(int completionMs, int errors) {
  final sec = (completionMs / 1000).toStringAsFixed(1);
  return 'TMT-B (1-A-2-B-3-C-4-D) selesai dalam $sec detik dengan $errors salah ketuk. '
      'Pemantauan fleksibilitas kognitif non-diagnostik.';
}

class StroopSummary {
  final int congruentMedianMs;
  final int incongruentMedianMs;
  final int interferenceMs;
  final int accuracyPct;

  const StroopSummary({
    required this.congruentMedianMs,
    required this.incongruentMedianMs,
    required this.interferenceMs,
    required this.accuracyPct,
  });
}

StroopSummary summarizeStroop({
  required List<int> congruentRtsMs,
  required List<int> incongruentRtsMs,
  required int correctCount,
  required int totalTrials,
}) {
  final cong = computeMedianMs(congruentRtsMs);
  final incong = computeMedianMs(incongruentRtsMs);
  final acc = totalTrials > 0 ? ((correctCount / totalTrials) * 100).round() : 0;
  return StroopSummary(
    congruentMedianMs: cong,
    incongruentMedianMs: incong,
    interferenceMs: incong - cong,
    accuracyPct: acc.clamp(0, 100),
  );
}

