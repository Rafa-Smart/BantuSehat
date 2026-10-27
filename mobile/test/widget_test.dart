import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/main.dart';
import 'package:healty_mobile/presentation/screens/chat_screen.dart';
import 'package:healty_mobile/presentation/screens/home_screen.dart';
import 'package:healty_mobile/presentation/screens/radar_screen.dart';
import 'package:healty_mobile/presentation/screens/scanner_hub_screen.dart';
import 'package:healty_mobile/presentation/screens/soap_rme_screen.dart';

class _TestHttpOverrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) {
    return super.createHttpClient(context)
      ..badCertificateCallback = (cert, host, port) => true;
  }
}

void main() {
  setUpAll(() {
    HttpOverrides.global = _TestHttpOverrides();
  });

  testWidgets('HealtyApp smoke test renders home screen and navigates tabs', (WidgetTester tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 2.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(const HealtyApp());
    await tester.pumpAndSettle();

    // Verify HomeScreen elements
    expect(find.byType(HomeScreen), findsOneWidget);
    expect(find.text('MediCore AI'), findsOneWidget);
    expect(find.text('TERVALIDASI KEMENKES RI'), findsOneWidget);
    expect(find.text('LabScan'), findsOneWidget);
    expect(find.text('DermaScan'), findsOneWidget);
    expect(find.text('WoundScan'), findsOneWidget);
    expect(find.text('Radar Faskes'), findsOneWidget);

    // Navigate to Chat AI tab (index 1) via floating dock icon
    await tester.tap(find.byIcon(Icons.chat_bubble_outline_rounded).last);
    await tester.pumpAndSettle();
    expect(find.byType(ChatScreen), findsOneWidget);
    expect(find.text('Anamnesis Klinis AI'), findsOneWidget);

    // Navigate to Scanner Hub tab (index 2) via floating dock central scanner button
    await tester.tap(find.byIcon(Icons.camera_alt_rounded).last);
    await tester.pumpAndSettle();
    expect(find.byType(ScannerHubScreen), findsOneWidget);
    expect(find.text('Pusat Pemindaian Klinis'), findsOneWidget);

    // Navigate to Radar tab (index 3) via floating dock icon
    await tester.tap(find.byIcon(Icons.location_on_outlined).last);
    await tester.pumpAndSettle();
    expect(find.byType(RadarScreen), findsOneWidget);
    expect(find.text('Radar Faskes & Apotek'), findsOneWidget);

    // Navigate to RME SOAP tab (index 4) via floating dock icon
    await tester.tap(find.byIcon(Icons.description_outlined).last);
    await tester.pumpAndSettle();
    expect(find.byType(SoapRmeScreen), findsOneWidget);
    expect(find.text('Lembar RME & SOAP'), findsOneWidget);
  });
}
