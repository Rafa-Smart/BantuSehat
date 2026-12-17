import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/presentation/screens/patient_dashboard_clone_mobile.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets('dashboard pasien rapi pada lebar 320 piksel dan teks besar', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 700);
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    final appState = HealtyAppState();
    addTearDown(appState.dispose);
    void noop() {}
    await tester.pumpWidget(
      MaterialApp(
        home: PatientDashboardCloneMobile(
          appState: appState,
          onScreening: (_, _) {},
          onScreeningHome: noop,
          onConsultation: noop,
          onReminders: noop,
          onEarlyDetection: noop,
          onVision: noop,
          onHearing: noop,
          onHeartRate: noop,
          onSos: noop,
          onChat: noop,
          onProfile: noop,
          onRecords: noop,
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Cari skrining, konsultasi, obat…'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Mulai skrining'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Mulai skrining'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.scrollUntilVisible(
      find.text('Deteksi Dini'),
      250,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pump();
    expect(tester.takeException(), isNull);
  });
}
