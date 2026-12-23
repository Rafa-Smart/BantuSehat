import '../../domain/entities/chat_suggested_action.dart';

/// Hanya rute aplikasi internal dan panggilan 119 yang boleh dibuka (sama web).
bool isSafeActionHref(String href) =>
    href.startsWith('/app/') || href == 'tel:119';

String? _trimmedText(Object? value) {
  if (value is! String) return null;
  final trimmed = value.trim();
  return trimmed.isEmpty ? null : trimmed;
}

/// Setara `Number.isInteger`: 5 dan 5.0 diterima, 5.5 ditolak.
int? _integer(Object? value) {
  if (value is int) return value;
  if (value is double && value.isFinite && value == value.truncateToDouble()) {
    return value.toInt();
  }
  return null;
}

/// Port 1:1 `mapChatSuggestedAction` web; `null` bila aksi tidak valid/tidak aman.
ChatSuggestedAction? mapChatSuggestedAction(Object? raw) {
  if (raw is! Map) return null;
  final id = _trimmedText(raw['id']);
  final label = _trimmedText(raw['label']);
  final rawKind = raw['kind'];
  final kind = rawKind is String
      ? ChatSuggestedActionKind.fromWire(rawKind)
      : null;
  if (id == null || label == null || kind == null) return null;

  final rawHref = raw['href'];
  final trimmedHref = rawHref is String ? rawHref.trim() : null;
  final href = trimmedHref != null && isSafeActionHref(trimmedHref)
      ? trimmedHref
      : null;
  if ((kind == ChatSuggestedActionKind.navigate ||
          kind == ChatSuggestedActionKind.emergencyCall) &&
      href == null) {
    return null;
  }

  final deepenRound = _integer(raw['deepen_round']);
  return ChatSuggestedAction(
    id: id,
    label: label,
    kind: kind,
    tone: ChatSuggestedActionTone.fromWire(raw['tone']),
    replyText: _trimmedText(raw['reply_text']),
    patchPainScale: _integer(raw['patch_pain_scale']),
    patchDurationDays: _integer(raw['patch_duration_days']),
    href: href,
    deepenRound: deepenRound != null && deepenRound > 0 ? deepenRound : null,
  );
}

/// Memetakan daftar mentah `suggested_actions`, membuang item tidak valid.
List<ChatSuggestedAction> mapChatSuggestedActions(Object? raw) {
  if (raw is! List) return const [];
  return List.unmodifiable(
    raw.map(mapChatSuggestedAction).whereType<ChatSuggestedAction>(),
  );
}
