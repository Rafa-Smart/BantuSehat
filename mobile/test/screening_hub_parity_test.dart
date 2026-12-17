import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/patient_consent_entity.dart';
import 'package:healty_mobile/domain/repositories/i_auth_repository.dart';
import 'package:healty_mobile/domain/repositories/i_patient_consent_repository.dart';
import 'package:healty_mobile/main.dart';
import 'package:healty_mobile/presentation/screens/home_screen.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';

Future<void> _pumpUi(WidgetTester tester) async {
  for (var frame = 0; frame < 5; frame++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

class _TestHttpOverrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) {
    return super.createHttpClient(context)
      ..badCertificateCallback = (cert, host, port) => true;
  }
}

class _ConsentRepository implements IPatientConsentRepository {
  bool accepted = true;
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
    accepted = true;
    return _status();
  }

  @override
  Future<void> withdraw() async {
    accepted = false;
  }
}

class _SignedInAuth implements IAuthRepository {
  bool signedIn = true;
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

  testWidgets(
    'HomeScreen opens screening catalog and filters its available modules',
    (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 2.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      await tester.pumpWidget(
        HealtyApp(
          roleLoader: _stubRole,
          auth: _SignedInAuth(),
          patientConsentRepository: _ConsentRepository(),
          accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
        ),
      );
      await _pumpUi(tester);

      expect(find.byType(HomeScreen), findsOneWidget);

      await tester.tap(find.text('Mulai skrining'));
      await _pumpUi(tester);

      // Verify screening hub header & filter chips
      expect(find.text('Pilih topik wawancara'), findsOneWidget);
      expect(find.text('Keluhan Ringan'), findsOneWidget);
      expect(find.text('Prioritas'), findsOneWidget);
      expect(find.text('Semua (14)'), findsOneWidget);
      expect(find.text('Keluhan Ringan (5)'), findsOneWidget);
      expect(find.text('Prioritas (9)'), findsOneWidget);

      // Verify mild module card is present initially
      expect(find.text('Flu & Batuk'), findsOneWidget);
      expect(find.text('Sakit Maag'), findsOneWidget);

      // Switch to Keluhan Ringan (5)
      await tester.ensureVisible(find.text('Keluhan Ringan (5)'));
      await _pumpUi(tester);
      await tester.tap(find.text('Keluhan Ringan (5)'));
      await _pumpUi(tester);

      expect(find.text('Flu & Batuk'), findsOneWidget);
      expect(find.text('Sakit Maag'), findsOneWidget);
      expect(find.text('Prioritas'), findsNothing);

      // Switch to Prioritas
      await tester.ensureVisible(find.text('Prioritas (9)'));
      await _pumpUi(tester);
      await tester.tap(find.text('Prioritas (9)'));
      await _pumpUi(tester);

      expect(find.text('Diabetes'), findsOneWidget);
      expect(find.text('DBD (Dengue)'), findsOneWidget);
      expect(find.text('Keluhan Ringan'), findsNothing);

      // Switch back to Semua
      await tester.ensureVisible(find.text('Semua (14)'));
      await _pumpUi(tester);
      await tester.tap(find.text('Semua (14)'));
      await _pumpUi(tester);

      expect(find.text('Flu & Batuk'), findsOneWidget);
    },
  );
}

/// Peran uji untuk HealtyApp: pasien, tanpa panggilan jaringan.
Future<String?> _stubRole() async => 'patient';
