import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/emergency_first_aid_guide.dart';
import 'package:healty_mobile/presentation/screens/clinical_info_screen.dart';
import 'package:healty_mobile/presentation/screens/medical_disclaimer_screen.dart';
import 'package:healty_mobile/presentation/screens/privacy_policy_screen.dart';

Widget _wrap(Widget child) => MaterialApp(home: child);

void main() {
  testWidgets('medical disclaimer shows CDSS, regulation, and 119 protocol', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(const MedicalDisclaimerScreen()));

    expect(
      find.text('Disclaimer Medis & Batas Tanggung Jawab'),
      findsOneWidget,
    );
    expect(
      find.text('1. Status Clinical Decision Support System (CDSS)'),
      findsOneWidget,
    );
    expect(find.text('2. Standar Regulasi KMK 1186 & BPOM'), findsOneWidget);
    expect(find.text('3. Batasan Tanggung Jawab Hukum'), findsOneWidget);
    expect(find.text('Hubungi 119'), findsOneWidget);
  });

  testWidgets('privacy policy shows the four UU PDP sections', (tester) async {
    await tester.pumpWidget(_wrap(const PrivacyPolicyScreen()));

    // AppBar title and page headline both read "Kebijakan Privasi".
    expect(find.text('Kebijakan Privasi'), findsNWidgets(2));
    expect(
      find.text('1. Prinsip Pemrosesan Data Pribadi Kesehatan'),
      findsOneWidget,
    );
    expect(find.text('2. Hak Subjek Data Pasien'), findsOneWidget);
    expect(find.text('3. Penghapusan Akun Berjenjang'), findsOneWidget);
    expect(find.textContaining('privasi@bantusehat.id'), findsOneWidget);
  });

  testWidgets('clinical info opens full disclaimer and privacy pages', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(const ClinicalInfoScreen()));

    await tester.tap(find.text('Disclaimer Medis Lengkap'));
    await tester.pumpAndSettle();
    expect(
      find.text('Disclaimer Medis & Batas Tanggung Jawab'),
      findsOneWidget,
    );

    await tester.tap(find.byTooltip('Kembali'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Kebijakan Privasi Lengkap'));
    await tester.pumpAndSettle();
    expect(find.text('2. Hak Subjek Data Pasien'), findsOneWidget);
  });

  test('first-aid guides mirror the web set and order', () {
    expect(emergencyFirstAidGuides.map((guide) => guide.id).toList(), [
      'cpr',
      'choking',
      'bleeding',
      'anaphylaxis',
      'seizure',
    ]);
    for (final guide in emergencyFirstAidGuides) {
      expect(guide.steps, isNotEmpty, reason: guide.id);
      expect(guide.warningNote, isNotEmpty, reason: guide.id);
    }
  });
}
