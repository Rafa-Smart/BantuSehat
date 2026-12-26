import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/security/biometric_authenticator.dart';
import 'package:healty_mobile/core/security/cooldown_guard.dart';
import 'package:healty_mobile/core/security/passcode_hasher.dart';
import 'package:healty_mobile/data/auth/auth_session_store.dart';
import 'package:healty_mobile/data/security/app_lock_store.dart';
import 'package:healty_mobile/presentation/security/app_lock_controller.dart';
import 'package:healty_mobile/presentation/security/app_lock_gate.dart';
import 'package:healty_mobile/presentation/widgets/settings/settings_security_tab.dart';

class _Bio implements BiometricAuthenticator {
  @override
  Future<bool> isAvailable() async => true;
  @override
  Future<bool> authenticate(String reason) async => true;
}

AppLockController _controller() => AppLockController(
  store: AppLockStore(MemoryAuthSessionStore()),
  biometric: _Bio(),
  hasher: const PasscodeHasher(iterations: 20),
);

Widget _app(AppLockController c, {Widget home = const Text('ISI-APP')}) =>
    MaterialApp(
      home: Scaffold(body: home),
      builder: (context, child) => AppLockGate(
        controller: c,
        isSignedIn: () => true,
        onForgot: () async {},
        child: child!,
      ),
    );

void main() {
  testWidgets(
    'terkunci menutup isi; kata sandi benar membuka; salah berulang memunculkan popup hitung mundur',
    (tester) async {
      final c = _controller();
      await c.load();
      await c.enable('benar-123');
      c.lockNow();
      await tester.pumpWidget(_app(c));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('app-lock-screen')), findsOneWidget);

      for (var i = 0; i < 6; i++) {
        await tester.enterText(
          find.byKey(const Key('app-lock-field')),
          'salah-123',
        );
        await tester.tap(find.byKey(const Key('app-lock-submit')));
        await tester.pumpAndSettle();
      }
      expect(find.byKey(const Key('cooldown-remaining')), findsOneWidget);
      expect(find.textContaining('detik'), findsWidgets);
      await tester.tap(find.text('Mengerti'));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('app-lock-screen')), findsOneWidget);
    },
  );

  testWidgets('kata sandi benar membuka kunci', (tester) async {
    final c = _controller();
    await c.load();
    await c.enable('benar-123');
    c.lockNow();
    await tester.pumpWidget(_app(c));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('app-lock-field')),
      'benar-123',
    );
    await tester.tap(find.byKey(const Key('app-lock-submit')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('app-lock-screen')), findsNothing);
    expect(find.text('ISI-APP'), findsOneWidget);
  });

  testWidgets('pengaturan: aktifkan kunci lalu sidik jari', (tester) async {
    final c = _controller();
    await c.load();
    await tester.pumpWidget(
      _app(c, home: const SingleChildScrollView(child: SettingsSecurityTab())),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('security-lock-switch')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('lock-new')), 'benar-123');
    await tester.enterText(find.byKey(const Key('lock-confirm')), 'benar-123');
    await tester.tap(find.byKey(const Key('lock-dialog-submit')));
    await tester.pumpAndSettle();
    expect(c.enabled, isTrue);
    await tester.tap(find.byKey(const Key('security-biometric-switch')));
    await tester.pumpAndSettle();
    expect(c.biometricEnabled, isTrue);
  });

  testWidgets('CooldownGuard menolak spam dan menampilkan popup', (
    tester,
  ) async {
    final guard = CooldownGuard('x');
    late BuildContext ctx;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (c) {
            ctx = c;
            return const SizedBox();
          },
        ),
      ),
    );
    var allowed = 0;
    for (var i = 0; i < 7; i++) {
      if (await guard.guard(ctx)) allowed++;
    }
    await tester.pumpAndSettle();
    expect(allowed, 5);
    expect(find.byKey(const Key('cooldown-remaining')), findsOneWidget);
  });
}
