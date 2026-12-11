/// Tombol saran AI di bawah balasan chat (port 1:1 entity web `ChatSuggestedAction`).
enum ChatSuggestedActionKind {
  quickReply('quick_reply'),
  navigate('navigate'),
  openParameters('open_parameters'),
  emergencyCall('emergency_call');

  const ChatSuggestedActionKind(this.wire);
  final String wire;

  static ChatSuggestedActionKind? fromWire(String value) {
    for (final kind in values) {
      if (kind.wire == value) return kind;
    }
    return null;
  }
}

enum ChatSuggestedActionTone {
  primary,
  secondary,
  danger;

  static ChatSuggestedActionTone fromWire(Object? value) {
    for (final tone in values) {
      if (tone.name == value) return tone;
    }
    return ChatSuggestedActionTone.secondary;
  }
}

class ChatSuggestedAction {
  const ChatSuggestedAction({
    required this.id,
    required this.label,
    required this.kind,
    required this.tone,
    this.replyText,
    this.patchPainScale,
    this.patchDurationDays,
    this.href,
    this.deepenRound,
  });

  final String id;
  final String label;
  final ChatSuggestedActionKind kind;
  final ChatSuggestedActionTone tone;
  final String? replyText;
  final int? patchPainScale;
  final int? patchDurationDays;
  final String? href;
  final int? deepenRound;

  /// Bentuk JSON entity web (camelCase, field kosong dihilangkan) untuk tes paritas.
  Map<String, Object> toParityJson() => {
    'id': id,
    'label': label,
    'kind': kind.wire,
    'tone': tone.name,
    'replyText': ?replyText,
    'patchPainScale': ?patchPainScale,
    'patchDurationDays': ?patchDurationDays,
    'href': ?href,
    'deepenRound': ?deepenRound,
  };
}
