import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/presentation/screens/onboarding_screen.dart';

void main() {
  testWidgets('OnboardingScreen steps through Bino slides and invokes onFinished', (tester) async {
    var finished = false;
    var sosTapped = false;

    await tester.pumpWidget(
      MaterialApp(
        home: OnboardingScreen(
          enableLottie: false,
          onFinished: () => finished = true,
          onEmergency: () => sosTapped = true,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Halo, aku Bino!'), findsOneWidget);
    expect(find.text('Lewati'), findsOneWidget);
    expect(find.text('Lanjut'), findsOneWidget);

    await tester.tap(find.text('Lanjut'));
    await tester.pumpAndSettle();
    expect(find.text('Ceritakan Keluhanmu'), findsOneWidget);

    await tester.tap(find.text('Darurat Medis? Akses SOS 119 Tanpa Login'));
    expect(sosTapped, isTrue);

    await tester.tap(find.text('Lewati'));
    expect(finished, isTrue);
  });
}
