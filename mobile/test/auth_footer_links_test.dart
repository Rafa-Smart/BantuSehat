import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/presentation/widgets/auth/auth_footer_links.dart';

void main() {
  testWidgets('Kebijakan Privasi dan Disclaimer Medis membuka halamannya', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: AuthFooterLinks(loading: false)),
      ),
    );

    await tester.tap(find.text('Kebijakan Privasi'));
    await tester.pumpAndSettle();
    expect(find.text('Kebijakan Privasi'), findsWidgets);
    expect(find.byType(AuthFooterLinks), findsNothing);

    Navigator.of(tester.element(find.byType(Scaffold).first)).pop();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Disclaimer Medis'));
    await tester.pumpAndSettle();
    expect(find.byType(AuthFooterLinks), findsNothing);
  });

  testWidgets('tautan dinonaktifkan saat memproses', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: AuthFooterLinks(loading: true)),
      ),
    );
    final button = tester.widget<TextButton>(
      find.widgetWithText(TextButton, 'Kebijakan Privasi'),
    );
    expect(button.onPressed, isNull);
  });
}
