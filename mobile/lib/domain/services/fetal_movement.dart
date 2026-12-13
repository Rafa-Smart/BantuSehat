import 'dart:math' as math;

import 'indicative_status.dart';

/// Count-to-10 fetal movement rules (Buku KIA Kemenkes / ACOG): 10 movements within 2 hours.
/// Mirrors `web/src/domain/services/fetal-movement.ts`; keep both in sync.
const int fetalTargetKicks = 10;
const int fetalWindowSeconds = 2 * 60 * 60;

enum FetalSessionStatus { inProgress, reached, windowElapsed, stoppedEarly }

extension FetalSessionStatusKey on FetalSessionStatus {
  /// Value stored in `result.status` (identical to the web build).
  String get key => switch (this) {
        FetalSessionStatus.windowElapsed => 'window_elapsed',
        FetalSessionStatus.stoppedEarly => 'stopped_early',
        FetalSessionStatus.inProgress => 'in_progress',
        FetalSessionStatus.reached => 'reached',
      };
}

class FetalSessionEvaluation {
  final FetalSessionStatus status;
  final bool finished;
  final IndicativeStatus severity;
  final String title;
  final String interpretation;

  const FetalSessionEvaluation({
    required this.status,
    required this.finished,
    required this.severity,
    required this.title,
    required this.interpretation,
  });
}

const String _consultAdvice =
    'Segera hubungi bidan, Puskesmas, atau IGD kebidanan. Jangan menunggu sampai besok.';

FetalSessionEvaluation evaluateFetalSession({
  required int kickCount,
  required int elapsedSeconds,
  required bool stoppedByUser,
}) {
  final minutes = math.max(1, (elapsedSeconds / 60).round());
  if (kickCount >= fetalTargetKicks) {
    return FetalSessionEvaluation(
      status: FetalSessionStatus.reached,
      finished: true,
      severity: IndicativeStatus.normal,
      title: 'Target 10 Gerakan Tercapai',
      interpretation:
          'Tercapai 10 gerakan dalam ±$minutes menit, masih dalam batas 2 jam. Tetap pantau pola gerakan harian janin.',
    );
  }
  if (elapsedSeconds >= fetalWindowSeconds) {
    return FetalSessionEvaluation(
      status: FetalSessionStatus.windowElapsed,
      finished: true,
      severity: IndicativeStatus.consult,
      title: 'Gerakan Kurang dari 10 dalam 2 Jam',
      interpretation: 'Hanya $kickCount gerakan dalam 2 jam. Ini di bawah target 10 gerakan. $_consultAdvice',
    );
  }
  if (stoppedByUser) {
    return FetalSessionEvaluation(
      status: FetalSessionStatus.stoppedEarly,
      finished: true,
      severity: IndicativeStatus.monitor,
      title: 'Sesi Dihentikan Sebelum Target',
      interpretation:
          'Sesi dihentikan pada menit ke-$minutes dengan $kickCount gerakan. Hasil ini belum bisa disimpulkan karena batas 2 jam belum tercapai. Ulangi sesi dan hitung sampai 10 gerakan atau 2 jam. Bila janin terasa jauh lebih jarang bergerak dari biasanya, ${_consultAdvice.toLowerCase()}',
    );
  }
  return const FetalSessionEvaluation(
    status: FetalSessionStatus.inProgress,
    finished: false,
    severity: IndicativeStatus.monitor,
    title: 'Sedang Menghitung',
    interpretation: '',
  );
}

String formatClock(int totalSeconds) {
  final safe = totalSeconds < 0 ? 0 : totalSeconds;
  final h = safe ~/ 3600;
  final m = (safe % 3600) ~/ 60;
  final s = safe % 60;
  String pad(int n) => n.toString().padLeft(2, '0');
  return h > 0 ? '$h:${pad(m)}:${pad(s)}' : '${pad(m)}:${pad(s)}';
}
