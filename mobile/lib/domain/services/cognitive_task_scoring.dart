import 'dart:math' as math;

import 'cognitive_screening_service.dart';

/// Skor murni per tugas kognitif; port 1:1 `web/src/domain/services/cognitive-task-scoring.ts`
/// (kontrak paritas `cognitive_task_scoring`).

typedef PvtScore = ({int median, int iqr, int lapses, String rel});

PvtScore scorePvt(List<int> samples, int falseStarts) => (
  median: computeMedianMs(samples),
  iqr: computeIqrMs(samples),
  lapses: countReactionLapses(samples),
  rel: falseStarts >= 3 ? 'low' : (falseStarts > 0 ? 'medium' : 'high'),
);

typedef RecallScore = ({
  int freeHits,
  int recogHits,
  int falseAlarms,
  int netRecognition,
  int best,
  String rel,
});

RecallScore scoreRecall(
  List<String> targets,
  String freeRecallInput,
  List<String> pickedWords,
  int mathCorrect,
) {
  final targetLower = targets.map((w) => w.toLowerCase()).toSet();
  final freeTokens = freeRecallInput
      .toLowerCase()
      .split(RegExp(r'[\s,;.\n]+'))
      .where((s) => s.isNotEmpty)
      .toSet();
  final freeHits = freeTokens.where(targetLower.contains).length;
  final recogHits = pickedWords.where(targets.contains).length;
  final falseAlarms = pickedWords.where((w) => !targets.contains(w)).length;
  final netRecognition = math.max(0, recogHits - falseAlarms);
  return (
    freeHits: freeHits,
    recogHits: recogHits,
    falseAlarms: falseAlarms,
    netRecognition: netRecognition,
    best: math.max(freeHits, netRecognition),
    rel: falseAlarms >= 2 ? 'low' : (mathCorrect >= 2 ? 'high' : 'medium'),
  );
}

/// Durasi trail dibatasi 1–300 detik.
int trailElapsedMs(int nowMs, int startMs) =>
    (nowMs - startMs).clamp(1000, 300000);

typedef TrailScore = ({double? ratioBA, String rel, bool tmtNormal});

/// [lastTmtAMs] adalah durasi TMT-A terakhir SETELAH hasil bagian ini dicatat.
TrailScore scoreTrailMaking(
  int elapsedMs, {
  required bool isPartB,
  required int? lastTmtAMs,
  required int errors,
}) {
  final timeLimitMs = isPartB ? 150000 : 90000;
  return (
    ratioBA: isPartB && lastTmtAMs != null && lastTmtAMs != 0
        ? double.parse((elapsedMs / lastTmtAMs).toStringAsFixed(2))
        : null,
    rel: errors <= 3 ? 'high' : 'medium',
    tmtNormal: errors <= 3 && elapsedMs <= timeLimitMs,
  );
}

/// Segmen 30 detik (0, 1, 2) dari tugas SDMT 90 detik.
int sdmtSegmentIndex(int remainingSec) {
  final elapsed = 90 - remainingSec;
  return elapsed < 30 ? 0 : (elapsed < 60 ? 1 : 2);
}

typedef SdmtScore = ({int acc, String rel});

SdmtScore scoreSdmt(int correct, int attempts) {
  final acc = attempts > 0 ? ((correct / attempts) * 100).round() : 0;
  return (acc: acc, rel: acc >= 75 ? 'high' : (acc >= 50 ? 'medium' : 'low'));
}
