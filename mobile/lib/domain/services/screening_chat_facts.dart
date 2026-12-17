import '../entities/clinical_journey.dart';

/// Pola kunci jawaban untuk durasi & skala nyeri (paritas `DURATION_KEY_RE` / `PAIN_KEY_RE` web).
final RegExp _durationKey = RegExp(
  r'(durasi|duration|lama|sejak|onset|hari)',
  caseSensitive: false,
);
final RegExp _painKey = RegExp(
  r'(pain|nyeri|skala_nyeri)',
  caseSensitive: false,
);

class ScreeningChatFacts {
  final List<JourneyAnsweredFact> answeredFacts;
  final int? knownDurationDays;
  final int? knownPainScale;

  const ScreeningChatFacts({
    required this.answeredFacts,
    this.knownDurationDays,
    this.knownPainScale,
  });
}

/// Mengubah jawaban skrining menjadi fakta untuk chat (paritas `extractScreeningFactsForChat` web).
ScreeningChatFacts extractScreeningFactsForChat(
  Map<String, dynamic> answers, {
  Map<String, String> questionLabels = const {},
}) {
  final facts = <JourneyAnsweredFact>[];
  int? duration;
  int? pain;
  for (final entry in answers.entries) {
    final summary = _formatAnswerSummary(entry.value);
    if (summary.isEmpty) continue;
    facts.add(
      JourneyAnsweredFact(
        questionId: entry.key,
        label: questionLabels[entry.key],
        answerSummary: summary.length > 500
            ? summary.substring(0, 500)
            : summary,
      ),
    );
    duration ??= _parseDurationDays(entry.key, entry.value);
    pain ??= _parsePainScale(entry.key, entry.value);
  }
  return ScreeningChatFacts(
    answeredFacts: List.unmodifiable(facts),
    knownDurationDays: duration,
    knownPainScale: pain,
  );
}

String _formatAnswerSummary(Object? value) {
  if (value == null) return '';
  if (value is List) {
    return value
        .map((item) => item.toString().trim())
        .where((s) => s.isNotEmpty)
        .join(', ');
  }
  if (value is bool) return value ? 'Ya' : 'Tidak';
  if (value is double && value == value.roundToDouble()) {
    return value.toInt().toString();
  }
  return value.toString().trim();
}

int? _parseDurationDays(String key, Object? value) {
  if (value is num) {
    if (!value.isFinite || value < 0 || value > 365) return null;
    return _durationKey.hasMatch(key) ? value.round() : null;
  }
  if (value is! String) return null;
  final trimmed = value.trim().toLowerCase();
  if (trimmed.isEmpty) return null;
  if (!_durationKey.hasMatch(key) &&
      !trimmed.contains('hari') &&
      !trimmed.contains('minggu')) {
    return null;
  }
  if (RegExp(r'baru|< ?1 ?hari|today|same_day').hasMatch(trimmed)) return 0;
  if (RegExp(
    r'(lt_2_days|kurang dari 2 hari|1\s*[-–]\s*2\s*hari|1_2_days|< ?2)',
  ).hasMatch(trimmed)) {
    return 1;
  }
  if (RegExp(r'(2\s*[-–]\s*3\s*hari|2_3_days)').hasMatch(trimmed)) return 2;
  if (RegExp(r'(3\s*[-–]\s*6\s*hari|3_6_days|3\s*[-–]\s*5\s*hari)')
      .hasMatch(trimmed)) {
    return 4;
  }
  if (RegExp(r'(>=?\s*1\s*minggu|lebih dari 1 minggu|gt_7_days|>=?\s*7\s*hari)')
      .hasMatch(trimmed)) {
    return 7;
  }
  final numMatch = RegExp(r'(\d+)\s*hari').firstMatch(trimmed);
  if (numMatch != null) {
    final parsed = int.tryParse(numMatch.group(1)!);
    if (parsed != null && parsed >= 0 && parsed <= 365) return parsed;
  }
  return null;
}

int? _parsePainScale(String key, Object? value) {
  if (!_painKey.hasMatch(key)) return null;
  if (value is num) {
    if (!value.isFinite || value < 0 || value > 10) return null;
    return value.round();
  }
  if (value is String) {
    final match = RegExp(r'^(\d{1,2})$').firstMatch(value.trim());
    if (match != null) {
      final parsed = int.parse(match.group(1)!);
      if (parsed >= 0 && parsed <= 10) return parsed;
    }
  }
  return null;
}
