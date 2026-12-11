import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/chat_suggested_action.dart';
import 'package:healty_mobile/domain/services/app_route_mapper.dart';
import 'package:healty_mobile/domain/services/chat_action_resolver.dart';

ChatSuggestedAction _action({
  String id = 'a',
  ChatSuggestedActionKind kind = ChatSuggestedActionKind.quickReply,
  String? replyText,
  int? pain,
  int? duration,
  String? href,
  int? deepenRound,
}) => ChatSuggestedAction(
  id: id,
  label: 'L',
  kind: kind,
  tone: ChatSuggestedActionTone.secondary,
  replyText: replyText,
  patchPainScale: pain,
  patchDurationDays: duration,
  href: href,
  deepenRound: deepenRound,
);

void main() {
  group('resolveChatAction', () {
    test('open_parameters membuka dialog parameter', () {
      expect(
        resolveChatAction(_action(kind: ChatSuggestedActionKind.openParameters)),
        isA<OpenParametersIntent>(),
      );
    });

    test('quick_reply tanpa replyText → Noop', () {
      expect(resolveChatAction(_action()), isA<NoopIntent>());
    });

    test('quick_reply memakai patch nyeri/durasi atau nilai saat ini', () {
      final intent = resolveChatAction(
        _action(replyText: 'halo', pain: 7),
        currentPainScale: 3,
        currentDurationDays: 2,
      ) as SendQuickReplyIntent;
      expect(intent.text, 'halo');
      expect(intent.mode, 'standard');
      expect(intent.deepenRound, isNull);
      expect(intent.painScale, 7);
      expect(intent.durationDays, 2);
    });

    test('deepen_symptoms → mode deepen, round default 1', () {
      final intent = resolveChatAction(
        _action(id: 'deepen_symptoms', replyText: 'lanjut'),
      ) as SendQuickReplyIntent;
      expect(intent.mode, 'deepen');
      expect(intent.deepenRound, 1);
      final second = resolveChatAction(
        _action(id: 'deepen_symptoms', replyText: 'lanjut', deepenRound: 3),
      ) as SendQuickReplyIntent;
      expect(second.deepenRound, 3);
    });

    test('navigate → NavigateIntent dari href', () {
      final intent = resolveChatAction(
        _action(kind: ChatSuggestedActionKind.navigate, href: '/app/scan?tab=derma'),
      ) as NavigateIntent;
      expect(intent.destination.section, AppSection.scanner);
      expect(intent.destination.scanTab, 'derma');
    });

    test('emergency_call → CallIntent tel:119', () {
      final intent = resolveChatAction(
        _action(kind: ChatSuggestedActionKind.emergencyCall, href: 'tel:119'),
      ) as CallIntent;
      expect(intent.uri.toString(), 'tel:119');
    });

    test('navigate/emergency tanpa href → Noop', () {
      expect(
        resolveChatAction(_action(kind: ChatSuggestedActionKind.navigate)),
        isA<NoopIntent>(),
      );
      expect(
        resolveChatAction(_action(kind: ChatSuggestedActionKind.emergencyCall)),
        isA<NoopIntent>(),
      );
    });
  });

  group('appDestinationFromHref', () {
    test('scan dengan tab valid dan tidak valid', () {
      expect(appDestinationFromHref('/app/scan?tab=wound').scanTab, 'wound');
      final bad = appDestinationFromHref('/app/scan?tab=xray');
      expect(bad.section, AppSection.scanner);
      expect(bad.scanTab, isNull);
    });

    test('rute bagian lain', () {
      expect(appDestinationFromHref('/app/radar').section, AppSection.radar);
      expect(appDestinationFromHref('/app/catatan').section, AppSection.soap);
      expect(appDestinationFromHref('/app/pengingat').section, AppSection.reminders);
      final s = appDestinationFromHref('/app/skrining?module=phq9');
      expect(s.section, AppSection.screening);
      expect(s.screeningModule, 'phq9');
      expect(appDestinationFromHref('/app/chat').section, AppSection.chat);
    });

    test('rute tak dikenal → home', () {
      expect(appDestinationFromHref('/app/entah').section, AppSection.home);
      expect(appDestinationFromHref('').section, AppSection.home);
    });
  });
}
