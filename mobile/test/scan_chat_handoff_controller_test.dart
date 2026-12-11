import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/scan_chat_handoff.dart';
import 'package:healty_mobile/presentation/controllers/scan_chat_handoff_controller.dart';

void main() {
  const handoff = ScanChatHandoff(prompt: 'detail', referralSource: 'DermaScan');

  test('handoff is consumed once', () {
    final controller = ScanChatHandoffController();
    controller.write(handoff);
    expect(controller.hasPending, isTrue);
    expect(controller.consume()?.prompt, 'detail');
    expect(controller.consume(), isNull);
    expect(controller.hasPending, isFalse);
  });

  test('handoff older than 15 minutes is dropped', () {
    var now = DateTime(2026, 12, 11, 8);
    final controller = ScanChatHandoffController(clock: () => now);
    controller.write(handoff);
    now = now.add(const Duration(minutes: 15, milliseconds: 1));
    expect(controller.consume(), isNull);
  });

  test('handoff exactly 15 minutes old is still valid', () {
    var now = DateTime(2026, 12, 11, 8);
    final controller = ScanChatHandoffController(clock: () => now);
    controller.write(handoff);
    now = now.add(const Duration(minutes: 15));
    expect(controller.consume()?.referralSource, 'DermaScan');
  });

  test('blank prompt is never handed over', () {
    final controller = ScanChatHandoffController();
    controller.write(const ScanChatHandoff(prompt: '  ', referralSource: 'x'));
    expect(controller.consume(), isNull);
  });

  test('consumed handoff becomes the active referral label until cleared', () {
    final controller = ScanChatHandoffController();
    controller.write(handoff);
    expect(controller.activeReferralSource, isNull);
    controller.consume();
    expect(controller.activeReferralSource, 'DermaScan');
    controller.clearActiveReferral();
    expect(controller.activeReferralSource, isNull);
  });
}
