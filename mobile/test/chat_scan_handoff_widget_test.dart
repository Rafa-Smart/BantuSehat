import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/di/service_locator.dart';
import 'package:healty_mobile/domain/entities/scan_chat_handoff.dart';
import 'package:healty_mobile/presentation/screens/chat_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets('chat fills the composer from a scan handoff and shows its label', (
    tester,
  ) async {
    final state = HealtyAppState();
    addTearDown(state.dispose);
    ServiceLocator.scanChatHandoffController().write(
      const ScanChatHandoff(
        prompt: 'Saya ingin mendiskusikan hasil LabScan berikut.',
        referralSource: 'Rujukan Hasil LabScan',
      ),
    );
    state.setTabIndex(1);

    await tester.pumpWidget(
      MaterialApp(home: Scaffold(body: ChatScreen(appState: state))),
    );
    await tester.pump();
    await tester.pump();

    final field = tester.widget<TextField>(find.byKey(const Key('chat-composer')));
    expect(field.controller?.text, 'Saya ingin mendiskusikan hasil LabScan berikut.');
    expect(find.text('Rujukan Hasil LabScan'), findsOneWidget);
    expect(ServiceLocator.scanChatHandoffController().hasPending, isFalse);

    await tester.tap(find.text('Bersihkan'));
    await tester.pump();
    expect(field.controller?.text, isEmpty);
    expect(find.text('Rujukan Hasil LabScan'), findsNothing);
  });
}
