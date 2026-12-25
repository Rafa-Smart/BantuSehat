import '../../domain/entities/chat_reminder_draft.dart';

final RegExp _timePattern = RegExp(r'^([01]\d|2[0-3]):[0-5]\d$');

String? _trimmed(Object? value) {
  if (value is! String) return null;
  final text = value.trim();
  return text.isEmpty ? null : text;
}

List<String> _strings(Object? value) => value is List
    ? value.whereType<String>().toList(growable: false)
    : const [];

int? _boundedInt(Object? value, int min, int max) {
  if (value is! num || value != value.roundToDouble()) return null;
  final days = value.toInt();
  return days < min || days > max ? null : days;
}

/// Setara `mapChatReminderDraft` web: data tidak lengkap diabaikan, jam tidak valid dibuang.
ChatReminderDraft? mapChatReminderDraft(Object? raw) {
  if (raw is! Map) return null;
  final name = _trimmed(raw['name']);
  if (name == null) return null;
  final times = _strings(
    raw['times'],
  ).where(_timePattern.hasMatch).toSet().toList()..sort();
  return ChatReminderDraft(
    name: name,
    matchedName: _trimmed(raw['matched_name']),
    bpomRef: _trimmed(raw['bpom_ref']),
    times: List.unmodifiable(times),
    missing: _strings(raw['missing']),
    startOffsetDays: _boundedInt(raw['start_offset_days'], 0, 30),
    durationDays: _boundedInt(raw['duration_days'], 1, 365),
  );
}

List<ChatReminderDraft> mapChatReminderDrafts(Object? raw) {
  if (raw is! List) return const [];
  return raw
      .map(mapChatReminderDraft)
      .whereType<ChatReminderDraft>()
      .toList(growable: false);
}
