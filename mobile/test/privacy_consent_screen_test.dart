import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/patient_consent_entity.dart';
import 'package:healty_mobile/presentation/screens/privacy_consent_screen.dart';

void main() {
  const status = PatientConsentEntity(
    accepted: false,
    noticeVersion: 'test-v1',
    acceptedAt: null,
    noticeTitle: 'Privasi data kesehatan',
    noticeSections: [
      PrivacyNoticeSection(
        heading: 'Data yang digunakan',
        body: 'Data kesehatan dipakai untuk layanan klinis.',
      ),
    ],
  );

  testWidgets('persetujuan tetap terkunci hingga tiga pernyataan dipilih', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 700);
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);

    var accepted = false;
    await tester.pumpWidget(
      MaterialApp(
        home: PrivacyConsentScreen(
          status: status,
          loadError: null,
          onAccept: () async => accepted = true,
          onRetry: () async {},
          onDeleteAccount: () async {},
          onSignOut: () {},
          onEmergency: () {},
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Sebelum melanjutkan'), findsOneWidget);
    expect(find.text('Data yang digunakan'), findsOneWidget);
    expect(
      tester
          .widget<FilledButton>(
            find.widgetWithText(FilledButton, 'Setujui & lanjutkan'),
          )
          .onPressed,
      isNull,
    );
    expect(tester.takeException(), isNull);

    for (var index = 0; index < 3; index++) {
      final checkbox = find.byType(CheckboxListTile).at(index);
      await Scrollable.ensureVisible(
        tester.element(checkbox),
        alignment: 0.5,
        alignmentPolicy: ScrollPositionAlignmentPolicy.explicit,
      );
      await tester.pump();
      await tester.tap(checkbox);
      await tester.pump();
    }

    final continueButton = find.widgetWithText(
      FilledButton,
      'Setujui & lanjutkan',
    );
    expect(tester.widget<FilledButton>(continueButton).onPressed, isNotNull);
    await tester.tap(continueButton);
    await tester.pump();
    expect(accepted, isTrue);
    expect(tester.takeException(), isNull);
  });
}
