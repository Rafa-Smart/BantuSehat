import '../entities/chat_suggested_action.dart';
import 'app_route_mapper.dart';

/// Apa yang harus dilakukan layar chat saat tombol saran ditekan.
sealed class ChatActionIntent {
  const ChatActionIntent();
}

class OpenParametersIntent extends ChatActionIntent {
  const OpenParametersIntent();
}

class SendQuickReplyIntent extends ChatActionIntent {
  const SendQuickReplyIntent({
    required this.text,
    required this.mode,
    this.deepenRound,
    this.painScale,
    this.durationDays,
  });

  final String text;
  final String mode; // standard | deepen
  final int? deepenRound;
  final int? painScale;
  final int? durationDays;
}

class NavigateIntent extends ChatActionIntent {
  const NavigateIntent(this.destination);
  final AppDestination destination;
}

class CallIntent extends ChatActionIntent {
  const CallIntent(this.uri);
  final Uri uri;
}

class NoopIntent extends ChatActionIntent {
  const NoopIntent();
}

/// Port `handleSuggestedAction` web: patch nyeri/durasi menimpa nilai saat ini.
ChatActionIntent resolveChatAction(
  ChatSuggestedAction action, {
  int? currentPainScale,
  int? currentDurationDays,
}) {
  switch (action.kind) {
    case ChatSuggestedActionKind.openParameters:
      return const OpenParametersIntent();
    case ChatSuggestedActionKind.navigate:
      final href = action.href;
      return href == null
          ? const NoopIntent()
          : NavigateIntent(appDestinationFromHref(href));
    case ChatSuggestedActionKind.emergencyCall:
      final href = action.href;
      return href == null ? const NoopIntent() : CallIntent(Uri.parse(href));
    case ChatSuggestedActionKind.quickReply:
      final text = action.replyText;
      if (text == null) return const NoopIntent();
      final isDeepen = action.id == 'deepen_symptoms';
      return SendQuickReplyIntent(
        text: text,
        mode: isDeepen ? 'deepen' : 'standard',
        deepenRound: isDeepen ? (action.deepenRound ?? 1) : null,
        painScale: action.patchPainScale ?? currentPainScale,
        durationDays: action.patchDurationDays ?? currentDurationDays,
      );
  }
}
