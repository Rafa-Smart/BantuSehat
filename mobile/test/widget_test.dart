import 'package:healty_mobile/domain/repositories/i_auth_repository.dart';
import 'package:healty_mobile/domain/repositories/i_patient_consent_repository.dart';
import 'package:healty_mobile/domain/entities/patient_consent_entity.dart';
import 'package:healty_mobile/presentation/screens/login_screen.dart';
import 'package:healty_mobile/presentation/screens/privacy_consent_screen.dart';

import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/main.dart';
import 'package:healty_mobile/presentation/screens/chat_screen.dart';
import 'package:healty_mobile/presentation/screens/home_screen.dart';
import 'package:healty_mobile/presentation/screens/radar_screen.dart';
import 'package:healty_mobile/presentation/screens/scanner_hub_screen.dart';
import 'package:healty_mobile/presentation/screens/soap_rme_screen.dart';
import 'package:healty_mobile/presentation/screens/profile_settings_screen.dart';
import 'package:healty_mobile/core/widgets/bino_mascot.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';

Future<void> _pumpUi(WidgetTester tester) async {
  for (var frame = 0; frame < 5; frame++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

MultiAccountVault _testAccountVault() =>
    MultiAccountVault(storage: InMemoryVaultStorage());

class _TestHttpOverrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) {
    return super.createHttpClient(context)
      ..badCertificateCallback = (cert, host, port) => true;
  }
}

class _ConsentRepository implements IPatientConsentRepository {
  _ConsentRepository({this.accepted = true});
  bool accepted;
  static const version = 'test-v1';

  PatientConsentEntity _status() => PatientConsentEntity(
    accepted: accepted,
    noticeVersion: version,
    acceptedAt: accepted ? '2026-11-11T00:00:00Z' : null,
    noticeTitle: 'Privasi data kesehatan',
    noticeSections: const [
      PrivacyNoticeSection(heading: 'Data', body: 'Data diproses dengan aman.'),
    ],
  );

  @override
  Future<PatientConsentEntity> getStatus() async => _status();

  @override
  Future<PatientConsentEntity> accept(String noticeVersion) async {
    expect(noticeVersion, version);
    accepted = true;
    return _status();
  }

  @override
  Future<void> withdraw() async {
    accepted = false;
  }
}

class _SignedInAuth implements IAuthRepository {
  _SignedInAuth({this.signedIn = true});
  bool signedIn;
  @override
  bool get isSignedIn => signedIn;
  @override
  Future<void> signIn(String email, String password) async {
    signedIn = true;
  }

  @override
  Future<void> signInWithGoogle() async {
    signedIn = true;
  }

  @override
  Future<bool> signUp(String email, String password) async {
    signedIn = true;
    return true;
  }

  @override
  Future<void> recoverPassword(String email) async {}

  @override
  Future<void> completePasswordRecovery(
    String callbackUrl,
    String newPassword,
  ) async {}

  @override
  Future<String> getAccessToken() async => 'test-token';
  @override
  Future<bool> restoreSession() async => false;
  @override
  Future<void> signOut() async {
    signedIn = false;
  }
}

void main() {
  setUpAll(() {
    HttpOverrides.global = _TestHttpOverrides();
  });

  testWidgets('signed-out users see login; logout clears the clinical shell', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 2.0;
    addTearDown(tester.view.resetPhysicalSize);

    final auth = _SignedInAuth(signedIn: false);
    await tester.pumpWidget(
      HealtyApp(
        auth: auth,
        patientConsentRepository: _ConsentRepository(),
        accountVault: _testAccountVault(),
      ),
    );
    await tester.pump();
    expect(find.byType(LoginScreen), findsOneWidget);
    expect(find.byType(HomeScreen), findsNothing);
    await tester.enterText(
      find.byType(TextFormField).at(0),
      'patient@example.com',
    );
    await tester.enterText(find.byType(TextFormField).at(1), 'test-password');
    await tester.tap(find.widgetWithText(FilledButton, 'Masuk'));
    await _pumpUi(tester);
    expect(find.byType(HomeScreen), findsOneWidget);
    await tester.tap(find.byTooltip('Akun'));
    await _pumpUi(tester);
    await tester.scrollUntilVisible(
      find.text('Keluar dari Akun Aktif'),
      400,
      scrollable: find.descendant(
        of: find.byType(ProfileSettingsScreen),
        matching: find.byType(Scrollable),
      ).first,
    );
    await tester.tap(find.text('Keluar dari Akun Aktif'));
    await _pumpUi(tester);
    expect(find.byType(LoginScreen), findsOneWidget);
    expect(find.byType(HomeScreen), findsNothing);
    // Drain background history restore timer if pending
    await tester.pump(const Duration(seconds: 30));
  });

  testWidgets('HealtyApp smoke test renders home screen and navigates tabs', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 2.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(
      HealtyApp(
        auth: _SignedInAuth(),
        patientConsentRepository: _ConsentRepository(),
        accountVault: _testAccountVault(),
      ),
    );
    await _pumpUi(tester);

    // Verify HomeScreen elements
    expect(find.byType(HomeScreen), findsOneWidget);
    expect(find.text('Mulai skrining'), findsOneWidget);
    expect(find.text('Jadwal Minggu Ini'), findsOneWidget);

    // The home dashboard links to scanner; other tabs use the floating dock.
    await tester.tap(find.text('Pindai kesehatan'));
    await _pumpUi(tester);
    expect(find.byType(ScannerHubScreen), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('nav-3')));
    await _pumpUi(tester);
    expect(find.byType(ChatScreen), findsOneWidget);
    expect(find.text('Chat AI'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('nav-4')));
    await _pumpUi(tester);
    await tester.tap(find.text('Pindai'));
    await _pumpUi(tester);
    expect(find.byType(ScannerHubScreen), findsOneWidget);
    expect(find.text('Pindai kesehatan'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('nav-4')));
    await _pumpUi(tester);
    await tester.tap(find.text('Radar'));
    await _pumpUi(tester);
    expect(find.byType(RadarScreen), findsOneWidget);
    expect(find.text('Radar kesehatan'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('nav-4')));
    await _pumpUi(tester);
    await tester.tap(find.text('Catatan'));
    await _pumpUi(tester);
    expect(find.byType(SoapRmeScreen), findsOneWidget);
    expect(find.text('Catatan medis'), findsOneWidget);
    // Drain API timeout timers started by the Radar tab in this smoke test.
    await tester.pump(const Duration(seconds: 30));
  });

  testWidgets('home screen keeps narrow phone layout within bounds', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(
      HealtyApp(
        auth: _SignedInAuth(),
        patientConsentRepository: _ConsentRepository(),
        accountVault: _testAccountVault(),
      ),
    );
    await _pumpUi(tester);

    expect(find.text('Mulai skrining'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Jadwal Minggu Ini'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Jadwal Minggu Ini'), findsOneWidget);
  });

  testWidgets('login and home stay usable at 320 px with larger text', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1.0;
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);

    final auth = _SignedInAuth(signedIn: false);
    await tester.pumpWidget(
      HealtyApp(
        auth: auth,
        patientConsentRepository: _ConsentRepository(),
        accountVault: _testAccountVault(),
      ),
    );
    await _pumpUi(tester);
    expect(find.byType(LoginScreen), findsOneWidget);
    expect(find.byType(BinoMascot), findsOneWidget);

    await tester.enterText(
      find.byType(TextFormField).at(0),
      'patient@example.com',
    );
    await tester.enterText(find.byType(TextFormField).at(1), 'test-password');
    tester.testTextInput.hide();
    await tester.drag(
      find.byType(SingleChildScrollView).first,
      const Offset(0, -550),
    );
    await _pumpUi(tester);
    await tester.tap(find.widgetWithText(FilledButton, 'Masuk'));
    await _pumpUi(tester);
    expect(find.byType(HomeScreen), findsOneWidget);

    await tester.tap(find.text('Pindai kesehatan'));
    await _pumpUi(tester);
    for (var index = 1; index <= 3; index++) {
      await tester.tap(find.byKey(ValueKey('nav-$index')));
      await _pumpUi(tester);
      final scrollable = find.byType(Scrollable);
      if (scrollable.evaluate().isNotEmpty) {
        await tester.drag(scrollable.first, const Offset(0, -420));
        await _pumpUi(tester);
      }
      await tester.pump(const Duration(seconds: 30));
    }
    await tester.pump(const Duration(seconds: 30));
  });

  testWidgets('clinical shell stays locked until consent is saved', (
    tester,
  ) async {
    final consent = _ConsentRepository(accepted: false);
    await tester.pumpWidget(
      HealtyApp(
        auth: _SignedInAuth(),
        patientConsentRepository: consent,
        accountVault: _testAccountVault(),
      ),
    );
    await _pumpUi(tester);

    expect(find.byType(PrivacyConsentScreen), findsOneWidget);
    expect(find.byType(HomeScreen), findsNothing);
    for (var index = 0; index < 3; index++) {
      final checkbox = find.byType(CheckboxListTile).at(index);
      await tester.ensureVisible(checkbox);
      await tester.tap(checkbox);
      await tester.pump();
    }
    await tester.tap(find.text('Saya setuju dan lanjut'));
    await _pumpUi(tester);

    expect(consent.accepted, isTrue);
    expect(find.byType(PrivacyConsentScreen), findsNothing);
    expect(find.byType(HomeScreen), findsOneWidget);
    // Drain background history restore timer if pending
    await tester.pump(const Duration(seconds: 30));
  });
}
