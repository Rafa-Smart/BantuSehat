import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/repositories/i_auth_repository.dart';
import 'package:healty_mobile/core/widgets/brand_mark.dart';
import 'package:healty_mobile/core/widgets/bino_mascot.dart';
import 'package:healty_mobile/presentation/screens/login_screen.dart';

class _FakeAuth implements IAuthRepository {
  bool signedIn = false;

  @override
  bool get isSignedIn => signedIn;

  @override
  Future<void> signIn(String email, String password) async => signedIn = true;

  @override
  Future<void> signInWithGoogle() async => signedIn = true;

  @override
  Future<bool> signUp(String email, String password) async => signedIn = true;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Future<(_FakeAuth, List<bool>, List<String>)> _pump(WidgetTester tester) async {
  tester.view.physicalSize = const Size(800, 2400);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  final auth = _FakeAuth();
  final chosen = <bool>[];
  final events = <String>[];
  await tester.pumpWidget(
    MaterialApp(
      home: LoginScreen(
        googleEnabled: true,
        auth: auth,
        onEmergency: () {},
        onRoleChosen: (wantsDoctor) {
          chosen.add(wantsDoctor);
          events.add('role:$wantsDoctor');
        },
        onSignedIn: () => events.add('signedIn'),
      ),
    ),
  );
  await tester.pump();
  return (auth, chosen, events);
}

void main() {
  testWidgets('mode masuk menawarkan pilihan peran Pasien atau Dokter', (
    tester,
  ) async {
    await _pump(tester);

    expect(find.text('Pasien'), findsOneWidget);
    expect(find.text('Dokter'), findsOneWidget);
  });

  testWidgets(
    'masuk dengan Google sebagai dokter mencatat niat sebelum masuk',
    (tester) async {
      final (_, chosen, events) = await _pump(tester);

      await tester.tap(find.text('Dokter'));
      await tester.pump();
      await tester.tap(find.text('Lanjutkan dengan Google'));
      await tester.pump();

      expect(chosen, [true]);
      expect(events, ['role:true', 'signedIn']);
    },
  );

  testWidgets(
    'masuk dengan Google tanpa memilih dokter mencatat peran pasien',
    (tester) async {
      final (_, chosen, _) = await _pump(tester);

      await tester.tap(find.text('Lanjutkan dengan Google'));
      await tester.pump();

      expect(chosen, [false]);
    },
  );

  testWidgets('login dan daftar sederhana pada layar 320 px', (tester) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(
        home: LoginScreen(
          googleEnabled: true,
          auth: _FakeAuth(),
          onSignedIn: () {},
          onEmergency: () {},
        ),
      ),
    );
    await tester.pump();
    expect(find.byType(BrandMark), findsOneWidget);
    expect(find.byType(BinoMascot), findsNothing);
    expect(find.text('SOS 119'), findsOneWidget);
    expect(tester.takeException(), isNull);

    final register = find.text('Belum punya akun? Daftar');
    await tester.ensureVisible(register);
    await tester.tap(register);
    await tester.pump();
    expect(find.text('Buat akun'), findsWidgets);
    expect(tester.takeException(), isNull);
  });
}
