import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/medical_profile_entity.dart';
import 'package:healty_mobile/domain/repositories/i_medical_profile_repository.dart';
import 'package:healty_mobile/presentation/controllers/medical_profile_wizard_controller.dart';
import 'package:healty_mobile/presentation/screens/medical_profile_wizard_screen.dart';

class _ProfileRepository implements IMedicalProfileRepository {
  @override
  Future<MedicalProfileEntity> get() async =>
      const MedicalProfileEntity(needsOnboarding: true);

  @override
  Future<MedicalProfileEntity> update(Map<String, dynamic> payload) async =>
      const MedicalProfileEntity(needsOnboarding: false);

  @override
  Future<void> skip() async {}

  @override
  Future<List<String>> suggest(
    String kind, {
    String query = '',
    int limit = 12,
  }) async => const [];
}

void main() {
  testWidgets('wizard remains usable on a narrow phone across steps', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 700);
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);

    final controller = MedicalProfileWizardController(
      repository: _ProfileRepository(),
    );
    await controller.load();
    addTearDown(controller.dispose);
    await tester.pumpWidget(
      MaterialApp(
        home: MedicalProfileWizardScreen(controller: controller, onDone: () {}),
      ),
    );
    expect(find.text('Lengkapi profil medis'), findsOneWidget);
    expect(find.text('Siapa nama lengkap Anda?'), findsOneWidget);
    expect(tester.takeException(), isNull);

    await tester.enterText(
      find.byKey(const Key('onb-fullname')),
      'Siti Aminah',
    );
    tester.testTextInput.hide();
    controller.next();
    await tester.pump();
    controller.back();
    await tester.pump();
    expect(
      tester
          .widget<TextField>(find.byKey(const Key('onb-fullname')))
          .controller
          ?.text,
      'Siti Aminah',
    );

    for (var i = 0; i < 4; i++) {
      controller.next();
      await tester.pump();
      expect(tester.takeException(), isNull, reason: 'step ${i + 1}');
    }
    expect(find.text('Apakah Anda memiliki alergi?'), findsOneWidget);
    for (var i = 0; i < 2; i++) {
      controller.next();
      await tester.pump();
      expect(tester.takeException(), isNull, reason: 'step ${i + 5}');
    }
    expect(find.text('Obat yang rutin dikonsumsi?'), findsOneWidget);
  });
}
